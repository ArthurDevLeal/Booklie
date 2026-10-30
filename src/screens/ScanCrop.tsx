import { RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Button } from '../components/Button'
import { Sheet } from '../components/Sheet'
import { photoSpineSize } from '../lib/covers'
import { DEFAULT_QUAD, ENHANCE_CSS, detectCorners, enhance, rotateLeft, upright, warp, type Pixels, type Quad } from '../lib/scan'

const CORNERS = ['superior esquerdo', 'superior direito', 'inferior direito', 'inferior esquerdo']
const DETECT_SIDE = 256 // a detecção roda numa cópia pequena: rápida e ignora textura fina
const WORK_SIDE = 2400 // o recorte lê daqui; a foto inteira do iPhone (12 MP) pesaria demais
const SHOW_SIDE = 1600 // a foto na tela e na lupa: a original (12 MP ou mais no Android) pesa em cada quadro do arraste
const OUT_SIDE = 1200 // o mesmo máximo do shrink (ARCHITECTURE §6)
const LOUPE = 96
const ZOOM = 2.5

const WHOLE: Quad = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]

type Props = { file: Blob | null; title: string; spine: boolean; onDone: (blob: Blob) => void; onClose: () => void }

/**
 * Recortar (SCREENS §4): a foto da capa/lombada com os 4 cantos já no livro; ela ajusta arrastando e o app desentorta.
 * Lombada passa por uma prévia de como fica na estante, com Girar (a foto pode ter saído de cabeça para baixo).
 * Estado local, não `usePanel`: a foto é um Blob (não cabe no endereço) e abre de dentro do Editar livro, que já é um painel.
 */
export function ScanCrop({ file, title, spine, onDone, onClose }: Props) {
  return (
    <Sheet open={!!file} onClose={onClose} title={title}>
      {file && <Crop file={file} spine={spine} onDone={onDone} />}
    </Sheet>
  )
}

function Crop({ file, spine, onDone }: { file: Blob; spine: boolean; onDone: (blob: Blob) => void }) {
  const [image, setImage] = useState<{ url: string; img: HTMLImageElement }>()
  const [quad, setQuad] = useState<Quad>(DEFAULT_QUAD)
  const [boost, setBoost] = useState(false)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState<{ i: number; box: DOMRect }>()
  const box = useRef<HTMLDivElement>(null)
  // lombada já recortada, esperando ela conferir na prévia
  const [result, setResult] = useState<Pixels>()
  const [preview, setPreview] = useState<{ blob: Blob; url: string }>()

  useEffect(() => {
    if (!result) return setPreview(undefined)
    let url = ''
    let alive = true
    jpeg(result)
      .then((blob) => alive && setPreview({ blob, url: (url = URL.createObjectURL(blob)) }))
      .catch((error) => console.error('prévia falhou', error))
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [result])

  useEffect(() => {
    const url = URL.createObjectURL(file)
    const img = new Image() // <img> respeita a orientação EXIF da foto do iPhone
    img.src = url
    let alive = true
    let shown = ''
    img
      .decode()
      .then(async () => {
        if (!alive) return
        // a original é lida uma vez só aqui; a detecção e a tela usam a cópia menor
        const show = draw(img, SHOW_SIDE)
        setQuad(detectCorners(pixels(show, DETECT_SIDE)) ?? DEFAULT_QUAD)
        const blob = await new Promise<Blob | null>((resolve) => show.toBlob(resolve, 'image/jpeg', 0.9))
        if (!alive) return
        setImage({ url: blob ? (shown = URL.createObjectURL(blob)) : url, img })
      })
      .catch((error) => console.error('foto ilegível', error))
    return () => {
      alive = false
      URL.revokeObjectURL(url)
      if (shown) URL.revokeObjectURL(shown)
    }
  }, [file])

  const move = (i: number, x: number, y: number) => setQuad((q) => q.map((p, j) => (j === i ? { x: clamp(x), y: clamp(y) } : p)) as Quad)

  const onPointerMove = (e: PointerEvent) => {
    if (!drag) return
    move(drag.i, (e.clientX - drag.box.left) / drag.box.width, (e.clientY - drag.box.top) / drag.box.height)
  }

  const onKey = (i: number) => (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]
    if (!step) return
    e.preventDefault()
    move(i, quad[i].x + step[0], quad[i].y + step[1])
  }

  const finish = async (crop: boolean) => {
    if (!image) return
    setBusy(true)
    // deixa o "Recortando…" aparecer antes da conta pesada, que segura a tela
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))
    try {
      // "Usar como está" = recorte da foto inteira: passa pelo mesmo giro da lombada
      let out = warp(pixels(image.img, WORK_SIDE), crop ? quad : WHOLE, OUT_SIDE)
      if (spine) out = upright(out)
      if (boost) enhance(out)
      if (spine) {
        setResult(out)
        setBusy(false)
      } else onDone(await jpeg(out))
    } catch (error) {
      console.error('recorte falhou', error)
      alert('Não consegui usar essa foto. Tente outra.')
      setBusy(false)
    }
  }

  if (!image || (result && !preview)) return <div className="h-[55dvh] animate-pulse rounded-md bg-surface-2" />

  if (preview)
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-2">Assim ela fica na estante. Está de cabeça para baixo? Toque em Girar.</p>
        <div className="flex items-end justify-center gap-6 rounded-md bg-wood px-4 pt-6 pb-3">
          {/* mesma moldura e tamanho da Spine com foto */}
          <div
            role="img"
            aria-label="Prévia da lombada na estante"
            className="shrink-0 rounded-t-[4px] rounded-b-[2px] shadow-[inset_-3px_0_0_rgb(0_0_0/0.14),inset_2px_0_0_rgb(255_255_255/0.18),0_6px_12px_var(--shadow-tint)]"
            style={{ ...photoSpineSize(result!.width / result!.height), background: `center / 100% 100% url("${preview.url}")` }}
          />
          <img src={preview.url} alt="Lombada recortada" className="max-h-[180px] max-w-[60%] rounded-sm object-contain" />
        </div>
        <button type="button" onClick={() => setResult(rotateLeft(result!))} className="mx-auto flex h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 text-sm font-semibold text-ink-body">
          <RotateCcw size={16} aria-hidden />
          Girar
        </button>
        <div className="flex flex-col gap-1">
          <Button onClick={() => onDone(preview.blob)}>Usar esta foto</Button>
          <Button variant="text" onClick={() => setResult(undefined)}>
            Recortar de novo
          </Button>
        </div>
      </div>
    )

  const filter = boost ? ENHANCE_CSS : undefined
  const outline = quad.map((p) => `${p.x},${p.y}`).join(' ')
  const active = drag && quad[drag.i]

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-2">Arraste os cantos até as bordas do livro</p>
      <div ref={box} className="relative mx-auto w-fit touch-none select-none" onPointerMove={onPointerMove} onPointerUp={() => setDrag(undefined)} onPointerCancel={() => setDrag(undefined)}>
        {/* camada própria: mexer o canto redesenha só o contorno, não a foto (nem o filtro do Realçar) */}
        <img src={image.url} alt="" draggable={false} className="block max-h-[55dvh] max-w-full rounded-sm will-change-transform" style={{ filter }} />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 size-full">
          {/* escurece o que fica de fora do recorte */}
          <path d={`M0 0H1V1H0Z M${outline.replaceAll(' ', 'L')}Z`} fillRule="evenodd" className="fill-[var(--glass-clear-solid)]" />
          <polygon points={outline} vectorEffect="non-scaling-stroke" className="fill-none stroke-rose-ink stroke-2" />
        </svg>
        {quad.map((p, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Canto ${CORNERS[i]}`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              setDrag({ i, box: box.current!.getBoundingClientRect() })
            }}
            onPointerMove={onPointerMove}
            onKeyDown={onKey(i)}
            className="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
          >
            <span className={`size-5 rounded-full border-2 border-surface bg-rose-ink shadow-[0_2px_6px_var(--shadow-dark)] transition-transform ${drag?.i === i ? 'scale-125' : ''}`} />
          </button>
        ))}
        {/* lupa acima do dedo: o canto fica escondido debaixo dele */}
        {drag && active && (
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-full border-2 border-surface shadow-[0_4px_14px_var(--shadow-dark)]"
            style={{
              width: LOUPE,
              height: LOUPE,
              left: active.x * drag.box.width - LOUPE / 2,
              top: active.y * drag.box.height - (active.y * drag.box.height > LOUPE * 1.3 ? LOUPE * 1.3 : -LOUPE * 0.4),
              backgroundImage: `url(${image.url})`,
              backgroundSize: `${drag.box.width * ZOOM}px ${drag.box.height * ZOOM}px`,
              backgroundPosition: `${LOUPE / 2 - active.x * drag.box.width * ZOOM}px ${LOUPE / 2 - active.y * drag.box.height * ZOOM}px`,
              filter,
            }}
          >
            <span className="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full bg-rose-ink" />
          </div>
        )}
      </div>

      <button
        type="button"
        aria-pressed={boost}
        onClick={() => setBoost((b) => !b)}
        className={`mx-auto flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ${boost ? 'bg-rose text-rose-ink-strong' : 'bg-surface-2 text-ink-body'}`}
      >
        <Sparkles size={16} aria-hidden />
        Realçar
      </button>
      <div className="flex flex-col gap-1">
        <Button disabled={busy} onClick={() => void finish(true)}>
          {busy ? 'Recortando…' : 'Pronto'}
        </Button>
        <Button variant="text" disabled={busy} onClick={() => void finish(false)}>
          Usar como está
        </Button>
      </div>
    </div>
  )
}

/** Pixels → JPEG 0,8. */
function jpeg({ data, width, height }: Pixels) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  canvas.getContext('2d')!.putImageData(new ImageData(data as ImageDataArray, width, height), 0, 0)
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('foto vazia'))), 'image/jpeg', 0.8))
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** A foto (ou uma cópia dela) desenhada num canvas com no máximo `side` px no maior lado. `read`: vai ler os pixels (canvas na CPU). */
function draw(src: HTMLImageElement | HTMLCanvasElement, side: number, read = false) {
  const [w, h] = src instanceof HTMLImageElement ? [src.naturalWidth, src.naturalHeight] : [src.width, src.height]
  const scale = Math.min(1, side / Math.max(w, h))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(w * scale), height: Math.round(h * scale) })
  canvas.getContext('2d', { willReadFrequently: read })!.drawImage(src, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Mesma coisa, em pixels RGBA. */
function pixels(src: HTMLImageElement | HTMLCanvasElement, side: number): Pixels {
  const canvas = draw(src, side, true)
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
}
