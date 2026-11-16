import { useLiveQuery } from 'dexie-react-hooks'
import { Copy, Share } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { db } from '../lib/db'
import { coverOf, largeCover } from '../lib/photos'
import { cardDates, drawSticker, loadCover, stickerStats, toPng, type Accent, type Brand, type Ink, type Paper, type StatKey, type Template } from '../lib/sticker'

const TEMPLATES: { value: Template; label: string }[] = [
  { value: 'cover', label: 'Capa' },
  { value: 'row', label: 'Linha' },
  { value: 'numbers', label: 'Números' },
]
// só para livro terminado
const CARD: { value: Template; label: string } = { value: 'card', label: 'Ficha' }
const BOOK_STYLES: { value: '2d' | '3d'; label: string }[] = [
  { value: '2d', label: 'Capa reta' },
  { value: '3d', label: 'Em pé (3D)' },
]
// swatch = o token da bolinha
const INKS: { value: Ink; label: string; swatch: string }[] = [
  { value: 'light', label: 'Branco', swatch: '--on-dark' },
  { value: 'dark', label: 'Escuro', swatch: '--ink-dark' },
  { value: 'wine', label: 'Vinho', swatch: '--wine' },
]
const PAPERS: { value: Paper; label: string; swatch: string }[] = [
  { value: 'cream', label: 'Creme', swatch: '--paper' },
  { value: 'blush', label: 'Rosinha', swatch: '--sticker-paper-blush' },
  { value: 'white', label: 'Branco', swatch: '--sticker-paper-white' },
]
const ACCENTS: { value: Accent; label: string; swatch: string }[] = [
  { value: 'wine', label: 'Vinho', swatch: '--wine' },
  { value: 'ink', label: 'Tinta', swatch: '--ink-dark' },
  { value: 'green', label: 'Verde', swatch: '--sticker-green' },
  { value: 'blue', label: 'Azul', swatch: '--sticker-blue' },
]
const BRANDS: { value: Brand; label: string }[] = [
  { value: 'none', label: 'Nenhuma' },
  { value: 'name', label: 'Nome' },
  { value: 'logo', label: 'Amelie' },
  { value: 'both', label: 'Os dois' },
]
type Backdrop = 'check' | 'light' | 'dark'
const BACKDROPS: { value: Backdrop; label: string }[] = [
  { value: 'check', label: 'Transparente' },
  { value: 'light', label: 'Foto clara' },
  { value: 'dark', label: 'Foto escura' },
]
// fundo só da prévia (tokens --preview-*): mostra como o adesivo fica por cima de uma foto
const BACKDROP_STYLE: Record<Backdrop, React.CSSProperties> = {
  check: { background: 'repeating-conic-gradient(var(--preview-check) 0 25%, var(--surface) 0 50%) 0 0 / 20px 20px' },
  light: { background: 'var(--preview-light)' },
  dark: { background: 'var(--preview-dark)' },
}

type Props = { bookId: string | null; open: boolean; onClose: () => void; today: string }

/**
 * Compartilhar leitura (painel `compartilhar`): monta o adesivo PNG transparente, estilo Strava, para colar no story.
 * Só local: não grava nada nem dá moedas.
 */
export function ShareSticker({ bookId, open, onClose, today }: Props) {
  return (
    <Sheet open={open && !!bookId} onClose={onClose} title="Compartilhar leitura">
      {bookId && <Editor bookId={bookId} today={today} />}
    </Sheet>
  )
}

function Editor({ bookId, today }: { bookId: string; today: string }) {
  const data = useLiveQuery(async () => {
    const book = await db.books.get(bookId)
    if (!book || book.deleted_at) return null
    const readings = (await db.readings.toArray()).filter((r) => !r.deleted_at)
    const reading = readings.filter((r) => r.book_id === book.id).sort((a, b) => b.reading_number - a.reading_number)[0]
    if (!reading) return null
    const allLogs = (await db.reading_logs.toArray()).filter((l) => !l.deleted_at)
    return { book, reading, readings, allLogs, logs: allLogs.filter((l) => l.reading_id === reading.id) }
  }, [bookId])

  const [template, setTemplate] = useState<Template>('cover')
  const [book3d, setBook3d] = useState(true)
  const [ink, setInk] = useState<Ink>('light')
  const [paper, setPaper] = useState<Paper>('cream')
  const [accent, setAccent] = useState<Accent>('wine')
  const [backdrop, setBackdrop] = useState<Backdrop>('dark')
  const [toggles, setToggles] = useState<Partial<Record<StatKey, boolean>>>({})
  const [brand, setBrand] = useState<Brand>('both')
  const [loaded, setLoaded] = useState<{ url: string | undefined; img: HTMLImageElement | null }>()
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  // o PNG sai num segundo plano depois que a prévia para de mudar; copiar e compartilhar usam ele
  const [png, setPng] = useState<{ canvas: HTMLCanvasElement; blob: Blob } | null>(null)
  const [status, setStatus] = useState<'copied' | 'copy-failed' | 'share-failed' | null>(null)
  const preview = useRef<HTMLDivElement>(null)
  const drawId = useRef(0)

  const coverUrl = data ? coverOf(data.book) : undefined
  // undefined = a capa ainda está carregando (o desenho espera por ela); null = sem capa utilizável
  const cover = loaded && loaded.url === coverUrl ? loaded.img : undefined
  useEffect(() => {
    let alive = true
    void loadCover(coverUrl && largeCover(coverUrl)).then((img) => alive && setLoaded({ url: coverUrl, img }))
    return () => {
      alive = false
    }
  }, [coverUrl])

  const dates = data ? cardDates(data.reading, data.logs) : null
  const templates = dates ? [...TEMPLATES, CARD] : TEMPLATES
  const current = template === 'card' && !dates ? 'cover' : template
  const isCard = current === 'card'
  const stats = data
    ? stickerStats({ ...data, today })
        .filter((s) => (isCard ? CARD_KEYS.includes(s.key) : s.key !== 'review'))
        .map((s) => ({ ...s, on: toggles[s.key] ?? s.on }))
    : []
  // chave do desenho: só redesenha quando algo que aparece no adesivo muda
  const key = JSON.stringify([current, book3d, ink, paper, accent, brand, stats, dates, data?.book.title, data?.book.spine_color, data?.book.authors, cover?.src])

  useEffect(() => {
    if (!data || cover === undefined) return
    const id = ++drawId.current
    void drawSticker({ template: current, book3d, ink, paper, accent, stats, brand, book: data.book, cover, dates }).then((c) => {
      if (id === drawId.current) setCanvas(c) // outra opção foi tocada enquanto desenhava
    })
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps -- `key` resume as opções

  // a prévia é o próprio canvas (aparece na hora); o PNG, que é o lento, só depois que ela parar de mexer
  useEffect(() => {
    if (!canvas) return
    preview.current?.replaceChildren(canvas)
    let alive = true
    const timer = setTimeout(() => void toPng(canvas).then((blob) => alive && setPng({ canvas, blob })), 350)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [canvas])

  if (!data) return null
  const fileName = `booklie-${data.book.title.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase().slice(0, 40)}.png`
  // o PNG pronto é o da prévia que está na tela?
  const ready = png && png.canvas === canvas ? png.blob : null

  function copy() {
    if (!canvas) return
    setStatus(null)
    // sem await antes do write: o Safari só deixa copiar imagem dentro do toque, e aceita a imagem como promessa
    navigator.clipboard
      .write([new ClipboardItem({ 'image/png': ready ?? toPng(canvas) })])
      .then(() => setStatus('copied'))
      .catch(() => setStatus('copy-failed'))
  }

  function share() {
    if (!ready) return
    setStatus(null)
    const file = new File([ready], fileName, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).catch((e: unknown) => e instanceof DOMException && e.name === 'AbortError' ? undefined : setStatus('share-failed'))
      return
    }
    // navegador sem compartilhar arquivo (computador): baixa o PNG
    const url = URL.createObjectURL(ready)
    Object.assign(document.createElement('a'), { href: url, download: fileName }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <figure className="flex flex-col gap-2.5">
        <div
          role="img"
          aria-label={`Prévia do adesivo de ${data.book.title}`}
          className="flex h-[300px] items-center justify-center overflow-hidden rounded-[20px] p-5 transition-[background] duration-300 [&_canvas]:max-h-full [&_canvas]:max-w-full"
          style={BACKDROP_STYLE[backdrop]}
        >
          <div ref={preview} className="contents" />
          {!canvas && <span className="text-[15px] text-ink-2">Montando o adesivo…</span>}
        </div>
        <figcaption>
          <Segmented label="Fundo da prévia" options={BACKDROPS} value={backdrop} onChange={setBackdrop} />
        </figcaption>
      </figure>

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-[17px] font-bold">Modelo</h3>
        <Segmented label="Modelo do adesivo" options={templates} value={current} onChange={setTemplate} small={templates.length > 3} />
      </section>

      {current !== 'numbers' && (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-[17px] font-bold">Livro</h3>
          <Segmented label="Livro reto ou em pé" options={BOOK_STYLES} value={book3d ? '3d' : '2d'} onChange={(v) => setBook3d(v === '3d')} />
        </section>
      )}

      {isCard ? (
        <>
          <Swatches title="Papel" options={PAPERS} value={paper} onChange={setPaper} />
          <Swatches title="Cor do destaque" options={ACCENTS} value={accent} onChange={setAccent} />
        </>
      ) : (
        <Swatches title="Cor do texto" options={INKS} value={ink} onChange={setInk} />
      )}

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-[17px] font-bold">Mostrar</h3>
        <Form.Group className="bg-bg">
          {stats.map((s) => (
            <Form.Row key={s.key} label={SWITCH_LABEL[s.key]}>
              <Form.Switch checked={s.on} onChange={(on) => setToggles((t) => ({ ...t, [s.key]: on }))} />
            </Form.Row>
          ))}
        </Form.Group>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-[17px] font-bold">Marca BookLie</h3>
        <Segmented label="Marca no pé do adesivo" options={BRANDS} value={brand} onChange={setBrand} />
      </section>

      <div className="flex flex-col gap-3">
        <Button disabled={!canvas} onClick={copy}>
          <Copy size={20} aria-hidden />
          Copiar adesivo
        </Button>
        <Button variant="secondary" disabled={!ready} onClick={share}>
          <Share size={20} aria-hidden />
          Salvar ou compartilhar
        </Button>
        <p aria-live="polite" className={`min-h-10 text-center text-sm ${status === 'copied' ? 'font-semibold text-green-ink' : status ? 'text-amber-ink' : 'text-ink-2'}`}>
          {status === 'copied'
            ? 'Adesivo copiado! No Instagram, abra o story com a sua foto, toque e segure na tela e escolha Colar.'
            : status === 'copy-failed'
              ? 'Não deu para copiar. Use Salvar ou compartilhar e adicione pelo rolo da câmera.'
              : status === 'share-failed'
                ? 'Não deu para compartilhar. Tente de novo.'
                : 'Copie e cole no story por cima da sua foto, como adesivo.'}
        </p>
      </div>
    </div>
  )
}

/** Escolha de cor em bolinhas com nome (botão e não rádio escondido: no iPhone o toque na label às vezes não virava a escolha). */
function Swatches<T extends string>({ title, options, value, onChange }: { title: string; options: { value: T; label: string; swatch: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-display text-[17px] font-bold">{title}</h3>
      <div role="radiogroup" aria-label={title} className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={`press flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full text-sm ${o.value === value ? 'bg-rose font-bold text-rose-ink-strong' : 'bg-surface-2 font-medium text-ink'}`}
          >
            <span aria-hidden className="size-4 shrink-0 rounded-full shadow-[0_0_0_1px_var(--separator)]" style={{ background: `var(${o.swatch})` }} />
            <span className="truncate">{o.label}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

// o que a Ficha mostra (o resto é dos outros modelos)
const CARD_KEYS: StatKey[] = ['time', 'rating', 'review']

const SWITCH_LABEL: Record<StatKey, string> = {
  progress: 'Progresso',
  time: 'Tempo de leitura',
  today: 'Páginas de hoje',
  streak: 'Sequência',
  goal: 'Meta do dia',
  rating: 'Nota',
  year: 'Livros no ano',
  review: 'Comentário',
}
