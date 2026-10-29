import { Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Button } from '../components/Button'
import { Sheet } from '../components/Sheet'
import { shrink } from '../lib/photos'
import { DEFAULT_QUAD, ENHANCE_CSS, detectCorners, enhance, warp, type Pixels, type Quad } from '../lib/scan'

const CORNERS = ['superior esquerdo', 'superior direito', 'inferior direito', 'inferior esquerdo']
const DETECT_SIDE = 256 // a detecção roda numa cópia pequena: rápida e ignora textura fina
const WORK_SIDE = 2400 // o recorte lê daqui; a foto inteira do iPhone (12 MP) pesaria demais
const OUT_SIDE = 1200 // o mesmo máximo do shrink (ARCHITECTURE §6)
const LOUPE = 96
const ZOOM = 2.5

type Props = { file: Blob | null; title: string; onDone: (blob: Blob) => void; onClose: () => void }

/**
 * Recortar (SCREENS §4): a foto da capa/lombada com os 4 cantos já no livro; ela ajusta arrastando e o app desentorta.
 * Estado local, não `usePanel`: a foto é um Blob (não cabe no endereço) e abre de dentro do Editar livro, que já é um painel.
 */
export function ScanCrop({ file, title, onDone, onClose }: Props) {
  return (
    <Sheet open={!!file} onClose={onClose} title={title} subtitle="Arraste os cantos até as bordas do livro">
      {file && <Crop file={file} onDone={onDone} />}
    </Sheet>
  )
}

function Crop({ file, onDone }: { file: Blob; onDone: (blob: Blob) => void }) {
  const [image, setImage] = useState<{ url: string; img: HTMLImageElement }>()
  const [quad, setQuad] = useState<Quad>(DEFAULT_QUAD)
  const [boost, setBoost] = useState(false)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState<{ i: number; box: DOMRect }>()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    const img = new Image() // <img> respeita a orientação EXIF da foto do iPhone
    img.src = url
    let alive = true
    img
      .decode()
      .then(() => {
        if (!alive) return
        setQuad(detectCorners(pixels(img, DETECT_SIDE)) ?? DEFAULT_QUAD)
        setImage({ url, img })
      })
      .catch((error) => console.error('foto ilegível', error))
    return () => {
      alive = false
      URL.revokeObjectURL(url)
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
    try {
      if (!crop) return onDone(await shrink(file))
      const out = warp(pixels(image.img, WORK_SIDE), quad, OUT_SIDE)
      if (boost) enhance(out)
      const canvas = Object.assign(document.createElement('canvas'), { width: out.width, height: out.height })
      canvas.getContext('2d')!.putImageData(new ImageData(out.data as ImageDataArray, out.width, out.height), 0, 0)
      onDone(await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('foto vazia'))), 'image/jpeg', 0.8)))
    } catch (error) {
      console.error('recorte falhou', error)
      alert('Não consegui usar essa foto. Tente outra.')
      setBusy(false)
    }
  }

  if (!image) return <div className="h-[55dvh] animate-pulse rounded-md bg-surface-2" />

  const filter = boost ? ENHANCE_CSS : undefined
  const outline = quad.map((p) => `${p.x},${p.y}`).join(' ')
  const active = drag && quad[drag.i]

  return (
    <div className="flex flex-col gap-4">
      <div ref={box} className="relative mx-auto w-fit touch-none select-none" onPointerMove={onPointerMove} onPointerUp={() => setDrag(undefined)} onPointerCancel={() => setDrag(undefined)}>
        <img src={image.url} alt="" draggable={false} className="block max-h-[55dvh] max-w-full rounded-sm" style={{ filter }} />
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
          Pronto
        </Button>
        <Button variant="text" disabled={busy} onClick={() => void finish(false)}>
          Usar como está
        </Button>
      </div>
    </div>
  )
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** A foto desenhada com no máximo `side` px no maior lado, em pixels RGBA. */
function pixels(img: HTMLImageElement, side: number): Pixels {
  const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) })
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}
