import { Camera, ChevronLeft, ClipboardType, Copy, Pencil, Plus, ScanText, Share } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { EmptyState } from '../components/Amelie'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { IconButton } from '../components/IconButton'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import type { Book } from '../lib/db'
import { readPhoto } from '../lib/ocr'
import { drawQuoteSticker, type Backing, type QuoteMode } from '../lib/quoteSticker'
import { canSave, deleteQuote, MAX_QUOTE, saveQuote, useQuotes, type QuoteItem } from '../lib/quotes'
import { loadCover, toPng, type Brand, type Ink } from '../lib/sticker'
import { useBack } from '../lib/useBack'
import { usePanel } from '../lib/usePanel'
import { ScanCrop } from './ScanCrop'

/** Aba Citações do livro: chip para guardar um trecho novo e os cartões das citações dele. */
export function BookQuotes({ book }: { book: Book }) {
  const panel = usePanel()
  const quotes = useQuotes(book.id)
  if (!quotes) return null

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => panel.open('nova-citacao')}
        className="press flex h-9 items-center gap-1.5 self-start rounded-full border border-rose bg-surface pr-3.5 pl-2.5 text-sm font-bold text-rose-ink-strong"
      >
        <Plus size={18} aria-hidden />
        Nova citação
      </button>
      {quotes.length === 0 ? (
        <EmptyState message="Achou um trecho lindo? Tire foto da página ou digite aqui." className="pt-4" />
      ) : (
        <QuoteList items={quotes} />
      )}
      <QuotePanels book={book} items={quotes} />
    </div>
  )
}

/** Minhas citações (`/citacoes`): todas, da mais nova, com o livro de cada uma. */
export default function AllQuotes() {
  const back = useBack()
  const quotes = useQuotes()
  if (!quotes) return null

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-10">
      <IconButton aria-label="Voltar para a estante" onClick={back}>
        <ChevronLeft size={24} aria-hidden />
      </IconButton>
      <h1 className="mt-3.5 font-display text-[34px] leading-tight font-bold tracking-[-0.5px]">Citações</h1>
      {quotes.length > 0 && <p className="mt-1 text-[15px] text-ink-body">{quotes.length === 1 ? '1 trecho guardado' : `${quotes.length} trechos guardados`}</p>}
      {quotes.length === 0 ? (
        <EmptyState message="Os trechos que você guardar nos livros aparecem aqui." className="pt-14" />
      ) : (
        <div className="mt-6">
          <QuoteList items={quotes} showBook />
        </div>
      )}
      <QuotePanels items={quotes} />
    </main>
  )
}

function QuoteList({ items, showBook }: { items: QuoteItem[]; showBook?: boolean }) {
  const panel = usePanel()
  return (
    <ul className="flex flex-col gap-4">
      {items.map(({ quote, book, photo }) => (
        <li key={quote.id}>
          <button
            type="button"
            onClick={() => panel.open('citacao', { params: { citacao: quote.id } })}
            className="press flex w-full flex-col gap-3 rounded-[20px] bg-surface p-3 text-left shadow-[0_8px_24px_var(--shadow-tint)]"
          >
            {photo && <img src={photo} alt={quote.text ?? `Foto de um trecho de ${book.title}`} className="max-h-[360px] w-full rounded-[14px] object-cover object-top" />}
            {quote.text && (
              <span className={`font-display leading-snug text-ink ${photo ? 'line-clamp-3 text-[15px]' : 'line-clamp-6 px-1 pt-1 text-[19px] font-semibold'}`}>
                {photo ? quote.text : `“${quote.text}”`}
              </span>
            )}
            <span className="flex flex-col px-1">
              {showBook && <span className="truncate text-sm font-bold">{book.title}</span>}
              {quote.page != null && <span className="text-[13px] text-ink-2">Página {quote.page}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Painéis pelo endereço: `nova-citacao` (com o livro), `citacao&citacao=…` (compartilhar) e `editar-citacao&citacao=…`. */
function QuotePanels({ book, items }: { book?: Book; items: QuoteItem[] }) {
  const panel = usePanel()
  const current = items.find((i) => i.quote.id === panel.param('citacao'))
  return (
    <>
      {book && (
        <Sheet open={panel.panel === 'nova-citacao'} onClose={panel.close} title="Nova citação" subtitle={book.title}>
          <QuoteForm book={book} onDone={panel.close} />
        </Sheet>
      )}
      <Sheet open={panel.panel === 'editar-citacao' && !!current} onClose={panel.close} title="Editar citação" subtitle={current?.book.title}>
        {current && <QuoteForm book={current.book} item={current} onDone={panel.close} />}
      </Sheet>
      <Sheet open={panel.panel === 'citacao' && !!current} onClose={panel.close} title="Compartilhar citação" subtitle={current?.book.title}>
        {current && <QuoteShare item={current} onEdit={() => panel.open('editar-citacao', { params: { citacao: current.quote.id } })} />}
      </Sheet>
    </>
  )
}

/** Foto da página (passa pelo Recortar, com realce para a letra ficar nítida) e/ou o trecho digitado, e a página. */
function QuoteForm({ book, item, onDone }: { book: Book; item?: QuoteItem; onDone: () => void }) {
  const [text, setText] = useState(item?.quote.text ?? '')
  const [page, setPage] = useState(item?.quote.page ? String(item.quote.page) : '')
  const [file, setFile] = useState<File | null>(null)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [reading, setReading] = useState<'busy' | 'empty' | 'failed' | null>(null)
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo])

  const shown = photo?.url ?? item?.photo
  const valid = canSave({ text, page, photo: photo?.blob ?? null }, !!item?.photo)

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = '' // a mesma foto de novo dispara o change
    if (f) setFile(f)
  }

  /** Preenche o trecho com o texto da foto; se ela já digitou algo, pergunta antes de trocar. */
  async function transcribe(image: Blob | string, current: string) {
    if (current.trim() && !confirm('Trocar o trecho pelo texto da foto?')) return
    setReading('busy')
    try {
      const read = await readPhoto(image)
      if (read) setText(read.slice(0, MAX_QUOTE))
      setReading(read ? null : 'empty')
    } catch {
      setReading('failed')
    }
  }

  async function onSave() {
    setBusy(true)
    try {
      await saveQuote(book, { text, page, photo: photo?.blob ?? null }, item?.quote)
      onDone()
    } finally {
      setBusy(false)
    }
  }

  async function onDelete() {
    if (!item || !confirm('Apagar esta citação?')) return
    await deleteQuote(item.quote)
    onDone()
  }

  return (
    <div className="flex flex-col gap-4">
      {shown ? (
        <div className="relative">
          <img src={shown} alt="Foto do trecho" className="max-h-[300px] w-full rounded-[20px] bg-surface-2 object-contain" />
          <label className="glass press absolute right-2 bottom-2 flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-ink">
            <Camera size={16} aria-hidden />
            Trocar foto
            <input type="file" accept="image/*" capture="environment" onChange={pick} className="sr-only" />
          </label>
        </div>
      ) : (
        <label className="press flex h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-rose bg-bg text-[15px] font-semibold text-rose-ink-strong">
          <Camera size={26} aria-hidden />
          Tirar foto da página
          <input type="file" accept="image/*" capture="environment" onChange={pick} className="sr-only" />
        </label>
      )}
      {shown && (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={reading === 'busy'}
            onClick={() => void transcribe(photo?.blob ?? shown, text)}
            className="press flex h-9 items-center gap-1.5 self-start rounded-full border border-rose bg-surface pr-3.5 pl-2.5 text-sm font-bold text-rose-ink-strong disabled:opacity-60"
          >
            <ScanText size={18} aria-hidden />
            {reading === 'busy' ? 'Lendo a foto…' : 'Transcrever da foto'}
          </button>
          <p aria-live="polite" className="text-[13px] text-ink-2">
            {reading === 'failed'
              ? 'Não deu para ler a foto. Na primeira vez precisa de internet.'
              : reading === 'empty'
                ? 'Não achei texto na foto. Tente recortar mais perto do trecho.'
                : reading === 'busy'
                  ? 'Na primeira vez demora um pouquinho mais.'
                  : 'Confira o texto: a leitura pode trocar uma letra ou outra.'}
          </p>
        </div>
      )}
      <Form.TextArea
        label={shown ? 'Trecho (opcional)' : 'Ou digite o trecho'}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        maxLength={MAX_QUOTE}
        className="bg-bg font-display"
      />
      <Form.Group className="bg-bg">
        <Form.Row label="Página">
          <Form.Input value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, '').slice(0, 5))} inputMode="numeric" placeholder={`de ${book.page_count}`} />
        </Form.Row>
      </Form.Group>
      <Button disabled={!valid || busy} onClick={onSave}>
        Guardar citação
      </Button>
      {item && (
        <Button variant="text" onClick={onDelete}>
          Apagar citação
        </Button>
      )}
      <ScanCrop
        file={file}
        spine={false}
        title="Recortar o trecho"
        onClose={() => setFile(null)}
        onDone={(blob) => {
          setPhoto({ blob, url: URL.createObjectURL(blob) })
          setFile(null)
          if (!text.trim()) void transcribe(blob, text) // foto nova e trecho vazio: já transcreve
        }}
      />
    </div>
  )
}

const MODES: { value: QuoteMode; label: string }[] = [
  { value: 'photo', label: 'Foto' },
  { value: 'text', label: 'Texto' },
]
const BACKINGS: { value: Backing; label: string }[] = [
  { value: 'none', label: 'Transparente' },
  { value: 'card', label: 'Cartão' },
]
const INKS: { value: Ink; label: string }[] = [
  { value: 'light', label: 'Branco' },
  { value: 'dark', label: 'Escuro' },
  { value: 'wine', label: 'Vinho' },
]
const BRANDS: { value: Brand; label: string }[] = [
  { value: 'none', label: 'Nenhuma' },
  { value: 'name', label: 'Nome' },
  { value: 'logo', label: 'Amelie' },
  { value: 'both', label: 'Os dois' },
]

/** Prévia e envio do adesivo: transparente para o story, cartão para mandar no WhatsApp. */
function QuoteShare({ item, onEdit }: { item: QuoteItem; onEdit: () => void }) {
  const { quote, book, photo } = item
  const [mode, setMode] = useState<QuoteMode>(photo ? 'photo' : 'text')
  const [backing, setBacking] = useState<Backing>('card')
  const [ink, setInk] = useState<Ink>('light')
  const [brand, setBrand] = useState<Brand>('both')
  const [img, setImg] = useState<{ src: string | undefined; img: HTMLImageElement | null }>()
  const [png, setPng] = useState<{ blob: Blob; url: string } | null>(null)
  const [status, setStatus] = useState<'copied' | 'text-copied' | 'copy-failed' | 'share-failed' | null>(null)
  const drawId = useRef(0)

  const both = !!photo && !!quote.text
  const used: QuoteMode = photo && (mode === 'photo' || !quote.text) ? 'photo' : 'text'
  const loaded = img && img.src === photo ? img.img : undefined

  useEffect(() => {
    let alive = true
    void loadCover(photo).then((i) => alive && setImg({ src: photo, img: i }))
    return () => {
      alive = false
    }
  }, [photo])

  const key = JSON.stringify([used, backing, ink, brand, quote.text, quote.page, book.title, book.authors, loaded?.src])
  useEffect(() => {
    if (used === 'photo' && loaded === undefined) return // espera a foto
    const id = ++drawId.current
    void drawQuoteSticker({ mode: used, ink, brand, backing, quote, book, photo: loaded ?? null })
      .then(toPng)
      .then((blob) => id === drawId.current && setPng({ blob, url: URL.createObjectURL(blob) }))
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps -- `key` resume o que aparece no adesivo
  useEffect(() => () => void (png && URL.revokeObjectURL(png.url)), [png])

  const fileName = `booklie-citacao-${book.title.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase().slice(0, 30)}.png`

  function copy() {
    if (!png) return
    setStatus(null)
    // sem await antes do write: o Safari só deixa copiar imagem dentro do toque
    navigator.clipboard
      .write([new ClipboardItem({ 'image/png': png.blob })])
      .then(() => setStatus('copied'))
      .catch(() => setStatus('copy-failed'))
  }

  function copyText() {
    if (!quote.text) return
    setStatus(null)
    navigator.clipboard
      .writeText(quote.text)
      .then(() => setStatus('text-copied'))
      .catch(() => setStatus('copy-failed'))
  }

  function share() {
    if (!png) return
    setStatus(null)
    const file = new File([png.blob], fileName, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).catch((e: unknown) => (e instanceof DOMException && e.name === 'AbortError' ? undefined : setStatus('share-failed')))
      return
    }
    Object.assign(document.createElement('a'), { href: png.url, download: fileName }).click()
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div
        className="flex h-[320px] items-center justify-center overflow-hidden rounded-[20px] p-5"
        style={{ background: backing === 'card' ? 'var(--surface-2)' : ink === 'light' ? 'var(--preview-dark)' : 'var(--preview-light)' }}
      >
        {png ? (
          <img src={png.url} alt={`Prévia do adesivo da citação de ${book.title}`} className="size-full object-contain" />
        ) : (
          <span className="text-[15px] text-ink-2">Montando o adesivo…</span>
        )}
      </div>

      {both && (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-[17px] font-bold">Mostrar</h3>
          <Segmented label="O que vai no adesivo" options={MODES} value={used} onChange={setMode} />
        </section>
      )}
      <section className="flex flex-col gap-2">
        <h3 className="font-display text-[17px] font-bold">Fundo</h3>
        <Segmented label="Fundo do adesivo" options={BACKINGS} value={backing} onChange={setBacking} />
      </section>
      {backing === 'none' && (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-[17px] font-bold">Cor do texto</h3>
          <Segmented label="Cor do texto" options={INKS} value={ink} onChange={setInk} />
        </section>
      )}
      <section className="flex flex-col gap-2">
        <h3 className="font-display text-[17px] font-bold">Marca BookLie</h3>
        <Segmented label="Marca no pé do adesivo" options={BRANDS} value={brand} onChange={setBrand} />
      </section>

      <div className="flex flex-col gap-3">
        <Button disabled={!png} onClick={share}>
          <Share size={20} aria-hidden />
          Enviar ou salvar
        </Button>
        <Button variant="secondary" disabled={!png} onClick={copy}>
          <Copy size={20} aria-hidden />
          Copiar para o story
        </Button>
        {quote.text && (
          <Button variant="secondary" onClick={copyText}>
            <ClipboardType size={20} aria-hidden />
            Copiar só o texto
          </Button>
        )}
        <p aria-live="polite" className={`min-h-10 text-center text-sm ${status === 'copied' || status === 'text-copied' ? 'font-semibold text-green-ink' : status ? 'text-amber-ink' : 'text-ink-2'}`}>
          {status === 'copied'
            ? 'Copiado! No story, toque e segure na tela e escolha Colar.'
            : status === 'text-copied'
              ? 'Texto copiado! Cole na legenda ou numa caixa de texto do story.'
              : status === 'copy-failed'
              ? 'Não deu para copiar. Use Enviar ou salvar.'
              : status === 'share-failed'
                ? 'Não deu para compartilhar. Tente de novo.'
                : backing === 'card'
                  ? 'O cartão fica bonito no WhatsApp e no feed.'
                  : 'Transparente: cole no story por cima de uma foto.'}
        </p>
        <Button variant="text" onClick={onEdit}>
          <Pencil size={18} aria-hidden />
          Editar citação
        </Button>
      </div>
    </div>
  )
}
