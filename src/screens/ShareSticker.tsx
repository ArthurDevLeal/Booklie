import { useLiveQuery } from 'dexie-react-hooks'
import { Copy, Share } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { db } from '../lib/db'
import { coverOf, largeCover } from '../lib/photos'
import { drawSticker, loadCover, stickerStats, toPng, type Brand, type Ink, type StatKey, type Template } from '../lib/sticker'

const TEMPLATES: { value: Template; label: string }[] = [
  { value: 'cover', label: 'Capa' },
  { value: 'row', label: 'Linha' },
  { value: 'numbers', label: 'Números' },
]
const INKS: { value: Ink; label: string; swatch: string }[] = [
  { value: 'light', label: 'Branco', swatch: 'bg-on-dark' },
  { value: 'dark', label: 'Escuro', swatch: 'bg-ink' },
  { value: 'wine', label: 'Vinho', swatch: 'bg-rose-ink-strong' },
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
  const [ink, setInk] = useState<Ink>('light')
  const [backdrop, setBackdrop] = useState<Backdrop>('dark')
  const [toggles, setToggles] = useState<Partial<Record<StatKey, boolean>>>({})
  const [brand, setBrand] = useState<Brand>('both')
  const [loaded, setLoaded] = useState<{ url: string | undefined; img: HTMLImageElement | null }>()
  const [png, setPng] = useState<{ blob: Blob; url: string } | null>(null)
  const [status, setStatus] = useState<'copied' | 'copy-failed' | 'share-failed' | null>(null)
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

  const stats = data ? stickerStats({ ...data, today }).map((s) => ({ ...s, on: toggles[s.key] ?? s.on })) : []
  // chave do desenho: só redesenha quando algo que aparece no adesivo muda
  const key = JSON.stringify([template, ink, brand, stats, data?.book.title, data?.book.spine_color, cover?.src])

  useEffect(() => {
    if (!data || cover === undefined) return
    const id = ++drawId.current
    void drawSticker({ template, ink, stats, brand, book: data.book, cover })
      .then(toPng)
      .then((blob) => {
        if (id !== drawId.current) return // outra opção foi tocada enquanto desenhava
        setPng({ blob, url: URL.createObjectURL(blob) })
      })
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps -- `key` resume as opções
  // a prévia anterior sai da memória quando chega a nova (e ao fechar)
  useEffect(() => () => {
    if (png) URL.revokeObjectURL(png.url)
  }, [png])

  if (!data) return null
  const fileName = `booklie-${data.book.title.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase().slice(0, 40)}.png`

  function copy() {
    if (!png) return
    setStatus(null)
    // sem await antes do write: o Safari só deixa copiar imagem dentro do toque
    navigator.clipboard
      .write([new ClipboardItem({ 'image/png': png.blob })])
      .then(() => setStatus('copied'))
      .catch(() => setStatus('copy-failed'))
  }

  function share() {
    if (!png) return
    setStatus(null)
    const file = new File([png.blob], fileName, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).catch((e: unknown) => e instanceof DOMException && e.name === 'AbortError' ? undefined : setStatus('share-failed'))
      return
    }
    // navegador sem compartilhar arquivo (computador): baixa o PNG
    Object.assign(document.createElement('a'), { href: png.url, download: fileName }).click()
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <figure className="flex flex-col gap-2.5">
        <div className="flex h-[300px] items-center justify-center overflow-hidden rounded-[20px] p-5 transition-[background] duration-300" style={BACKDROP_STYLE[backdrop]}>
          {png ? (
            // tamanho fixo (contain): com max-h/max-w o Safari mede antes da imagem carregar e ela aparece como uma barra fina
            <img src={png.url} alt={`Prévia do adesivo de ${data.book.title}`} className="size-full object-contain" />
          ) : (
            <span className="text-[15px] text-ink-2">Montando o adesivo…</span>
          )}
        </div>
        <figcaption>
          <Segmented label="Fundo da prévia" options={BACKDROPS} value={backdrop} onChange={setBackdrop} />
        </figcaption>
      </figure>

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-[17px] font-bold">Modelo</h3>
        <Segmented label="Modelo do adesivo" options={TEMPLATES} value={template} onChange={setTemplate} />
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-[17px] font-bold">Cor do texto</h3>
        <div role="radiogroup" aria-label="Cor do texto" className="flex gap-2">
          {INKS.map((o) => (
            // botão e não rádio escondido: no iPhone o toque na label às vezes não virava a escolha na primeira vez
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={o.value === ink}
              onClick={() => setInk(o.value)}
              className={`press flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm ${o.value === ink ? 'bg-rose font-bold text-rose-ink-strong' : 'bg-surface-2 font-medium text-ink'}`}
            >
              <span aria-hidden className={`size-4 rounded-full shadow-[0_0_0_1px_var(--separator)] ${o.swatch}`} />
              {o.label}
            </button>
          ))}
        </div>
      </section>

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
        <Button disabled={!png} onClick={copy}>
          <Copy size={20} aria-hidden />
          Copiar adesivo
        </Button>
        <Button variant="secondary" disabled={!png} onClick={share}>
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

const SWITCH_LABEL: Record<StatKey, string> = {
  progress: 'Progresso',
  today: 'Páginas de hoje',
  streak: 'Sequência',
  goal: 'Meta do dia',
  rating: 'Nota',
  year: 'Livros no ano',
}
