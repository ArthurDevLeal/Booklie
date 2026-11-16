import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Ellipsis, Library, Pencil, Share } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { CountUp } from '../components/CountUp'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { ProgressBar } from '../components/ProgressBar'
import { Segmented } from '../components/Segmented'
import { Stars } from '../components/Stars'
import { Swap } from '../components/Swap'
import { addPhoto, coverOf, largeCover } from '../lib/photos'
import { colorFor } from '../lib/covers'
import { formatDay } from '../lib/day'
import { db, rereadBook, resumeReading, startReading, type Book, type Reading, type ReadingLog } from '../lib/db'
import { currentPage, dailyGoal, percent } from '../lib/reading'
import { byTime } from '../lib/shelf'
import { useBack } from '../lib/useBack'
import { usePanel } from '../lib/usePanel'
import { useToday } from '../lib/useToday'
import { BookHistory } from './BookHistory'
import { BookMenu } from './BookMenu'
import { LogReading } from './LogReading'
import { RateBook } from './RateBook'
import { ShareSticker } from './ShareSticker'
import { SimilarBooks } from './SimilarBooks'
import { BookQuotes } from './Quotes'
import { EmptyState } from '../components/Amelie'
import * as Form from '../components/Form'
import { Sheet } from '../components/Sheet'
import { ScanCrop } from './ScanCrop'

const STATUS_LABEL: Record<Reading['status'], string> = { want: 'Quero ler', reading: 'Lendo', finished: 'Lido', abandoned: 'Abandonado' }
type Tab = 'details' | 'history' | 'quotes' | 'similar'
const TABS: { value: Tab; label: string }[] = [
  { value: 'details', label: 'Detalhes' },
  { value: 'history', label: 'Histórico' },
  { value: 'quotes', label: 'Citações' },
  { value: 'similar', label: 'Parecidos' },
]

export type BookData = { book: Book; readings: Reading[]; logs: ReadingLog[] }

/** Detalhe do livro (SCREENS §6, canvas "Detalhe do livro"). */
export default function BookDetail() {
  const { bookId } = useParams()
  const back = useBack()
  const today = useToday()
  const panel = usePanel()
  // aberto pelo link de um painel de dentro de uma aba: começa nessa aba
  const [tab, setTab] = useState<Tab>(panel.panel === 'registro' ? 'history' : panel.panel === 'parecido' ? 'similar' : panel.panel?.includes('citac') ? 'quotes' : 'details')
  // painel `avaliar`: cheer = comemoração "Livro terminado" quando vem do "Terminei"
  const cheer = (panel.data as { cheer?: string } | undefined)?.cheer

  // undefined = lendo o Dexie; null = não existe ou foi apagado
  const data = useLiveQuery(async (): Promise<BookData | null> => {
    const book = await db.books.get(bookId!)
    if (!book || book.deleted_at) return null
    const readings = (await db.readings.where('book_id').equals(book.id).toArray())
      .filter((r) => !r.deleted_at)
      .sort((a, b) => b.reading_number - a.reading_number || byTime(b.created_at, a.created_at))
    const logs = (await db.reading_logs.where('reading_id').anyOf(readings.map((r) => r.id)).toArray()).filter((l) => !l.deleted_at)
    return { book, readings, logs }
  }, [bookId])

  if (data === undefined) return null
  if (data === null || !data.readings.length) {
    return (
      <main className="px-5">
        <EmptyState message="Esse livro não está mais na sua estante." className="pt-[calc(env(safe-area-inset-top)+96px)]">
          <Link to="/estante" replace className="font-semibold text-accent">
            Ver a estante
          </Link>
        </EmptyState>
      </main>
    )
  }

  const { book, readings, logs } = data
  const reading = readings[0] // leitura atual = maior reading_number (PRD §4.4)
  const readingLogs = logs.filter((l) => l.reading_id === reading.id)
  const page = currentPage(book.page_count, readingLogs)
  const pct = percent(page, book.page_count)
  const goal = dailyGoal(reading, book.page_count, readingLogs, today)
  // vidro ao lado da ação principal (DESIGN §3); 54 px = a altura do botão rosa
  const shareButton = (
    <IconButton aria-label="Compartilhar leitura" className="size-[54px]!" onClick={() => panel.open('compartilhar')}>
      <Share size={22} aria-hidden />
    </IconButton>
  )

  return (
    <main className="relative overflow-x-clip pb-10">
      {/* hero: a capa nítida na largura toda, e o fundo sobe por cima dela até onde o título começa */}
      {/* máscara: o hero some em transparência no fim; só o degradê deixava 1 px da cor da capa na beirada (linha na altura dos botões) */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-[470px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_85%,transparent)]"
        style={{ background: book.spine_color ?? colorFor(book.title) }}
      >
        {/* a cor da capa fica por baixo enquanto a imagem carrega (ou se ela não existir) */}
        {coverOf(book) && <img src={largeCover(coverOf(book)!)} alt="" decoding="async" className="size-full object-cover object-top" />}
        {/* degradê do canvas "Tela do livro": capa inteira até 38%, 78% de fundo em 61%, só fundo a partir de 80% */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_38%,color-mix(in_srgb,var(--bg)_78%,transparent)_61%,var(--bg)_80%)]" />
      </div>

      <div className="relative flex flex-col gap-5 px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
        {/* presos no topo ao rolar: voltar e ⋯ sem precisar subir a tela toda; o meio deixa o toque passar */}
        <div className="pointer-events-none sticky top-[calc(env(safe-area-inset-top)+12px)] z-20 flex justify-between [&>*]:pointer-events-auto">
          <IconButton aria-label="Voltar" onClick={back}>
            <ChevronLeft size={22} aria-hidden />
          </IconButton>
          <div className="flex gap-2">
            <IconButton aria-label="Editar livro e leitura" onClick={() => panel.open('editar')}>
              <Pencil size={20} aria-hidden />
            </IconButton>
            <IconButton aria-label="Mais opções" onClick={() => panel.open('menu')}>
              <Ellipsis size={22} aria-hidden />
            </IconButton>
          </div>
        </div>

        <div className="mt-[196px] flex flex-col gap-1.5">
          <div className="flex gap-1.5">
            <span className="flex h-[26px] items-center rounded-full bg-rose px-3 text-[13px] font-bold text-accent">{STATUS_LABEL[reading.status]}</span>
            {reading.reading_number >= 2 && (
              <span className="flex h-[26px] items-center rounded-full bg-surface px-2.5 text-[13px] font-bold text-rose-ink-strong">{reading.reading_number}x</span>
            )}
          </div>
          <h1 className="line-clamp-3 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.5px]">{book.title}</h1>
          <p className="text-[15px] text-ink-body">{book.authors.join(', ')}</p>
          {(book.publisher || book.published_year) && (
            <p className="text-[13px] text-ink-2">{[book.publisher, book.published_year].filter(Boolean).join(', ')}</p>
          )}
          {reading.rating != null && <Stars rating={reading.rating} />}
        </div>

        {reading.status === 'reading' && (
          <div className="flex flex-col gap-2">
            <div className="mb-2 flex gap-3">
              <Button onClick={() => panel.open('registrar')}>Registrar leitura</Button>
              {shareButton}
            </div>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-[44px] leading-none font-extrabold tracking-[-1.5px] tabular-nums"><CountUp value={pct} /><span className="text-2xl font-bold">%</span></span>
              <span className="text-sm text-ink-2">
                página {page} de {book.page_count}
              </span>
            </div>
            <ProgressBar value={pct} className="h-2" />
            {goal && (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-2">
                  {goal.overdue ? 'Prazo vencido' : `${goal.goal} páginas por dia até ${formatDay(reading.target_end_on!)}`}
                </span>
                <span className="shrink-0 font-bold text-accent">{goal.left > 0 ? `faltam ${goal.left} hoje` : 'meta de hoje feita'}</span>
              </div>
            )}
          </div>
        )}
        {reading.status === 'abandoned' && <Button onClick={() => resumeReading(reading)}>Retomar leitura</Button>}
        {reading.status === 'want' && <Button onClick={() => panel.open('comecar')}>Começar a ler</Button>}
        {reading.status === 'finished' && (
          <div className="flex gap-3">
            {reading.rating == null ? <Button onClick={() => panel.open('avaliar')}>Avaliar</Button> : <Button onClick={() => rereadBook(reading, today)}>Reler</Button>}
            {shareButton}
          </div>
        )}

        <Segmented label="Seções do livro" options={TABS} value={tab} onChange={setTab} />

        <Swap index={TABS.findIndex((t) => t.value === tab)}>
          {tab === 'details' && <Details book={book} reading={reading} />}
          {tab === 'history' && <BookHistory data={data} today={today} />}
          {tab === 'quotes' && <BookQuotes book={book} />}
          {tab === 'similar' && <SimilarBooks book={book} />}
        </Swap>
      </div>

      <BookMenu book={book} reading={reading} today={today} />
      <Sheet open={panel.panel === 'lombada'} onClose={panel.close} title="Tirar foto da lombada?" subtitle={book.title}>
        <SpinePrompt bookId={book.id} onClose={panel.close} />
      </Sheet>
      <Sheet open={panel.panel === 'comecar'} onClose={panel.close} title="Começar a ler" subtitle={book.title}>
        <StartForm onStart={async (target) => {
          await startReading(reading, today, target)
          panel.close()
        }} today={today} />
      </Sheet>
      <LogReading
        book={book}
        reading={reading}
        logs={readingLogs}
        today={today}
        open={panel.panel === 'registrar' && reading.status === 'reading'}
        onClose={panel.close}
        onFinished={(message) => panel.open('avaliar', { state: { cheer: message } })}
      />
      <AnimatePresence>{panel.panel === 'avaliar' && <RateBook key="rate" reading={reading} cheer={cheer} onClose={panel.close} onSaved={cheer ? () => panel.open('compartilhar') : panel.close} />}</AnimatePresence>
      <ShareSticker bookId={book.id} open={panel.panel === 'compartilhar'} onClose={panel.close} today={today} />
    </main>
  )
}

/** Logo depois de adicionar: oferece a foto da lombada, que já vira a lombada da prateleira com a cor certa. */
function SpinePrompt({ bookId, onClose }: { bookId: string; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px] leading-snug text-ink-body">Com a foto da lombada, o livro aparece na prateleira do jeito que está na sua estante de verdade. Dá para tirar depois no lápis.</p>
      <label className="mt-2 flex h-[54px] cursor-pointer items-center justify-center gap-2 rounded-full bg-wine text-[17px] font-semibold text-on-wine shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_10px_24px_var(--shadow-wine)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-rose-ink">
        <Library size={20} aria-hidden />
        Tirar foto da lombada
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => {
            const picked = e.target.files?.[0]
            e.target.value = '' // a mesma foto de novo dispara o change
            if (picked) setFile(picked)
          }}
        />
      </label>
      <Button variant="text" onClick={onClose}>
        Agora não
      </Button>
      <ScanCrop
        file={file}
        spine
        title="Recortar a lombada"
        onClose={() => setFile(null)}
        onDone={(blob) => {
          void addPhoto(bookId, 'spine', blob)
          setFile(null)
          onClose()
        }}
      />
    </div>
  )
}

/** Começar um livro da fila: escolhe o prazo (ou nenhum) e vira Lendo hoje. */
function StartForm({ today, onStart }: { today: string; onStart: (target: string | null) => Promise<void> }) {
  const [target, setTarget] = useState('')
  return (
    <div className="flex flex-col gap-4">
      <Form.Group className="bg-bg">
        <Form.Row label="Quero terminar até">
          <Form.Date value={target} onChange={setTarget} min={today} placeholder="Sem prazo" highlight clearLabel="Remover prazo" />
        </Form.Row>
      </Form.Group>
      <p className="text-sm leading-snug text-ink-2">Com prazo, a Amelie calcula quantas páginas ler por dia. Dá para mudar depois no lápis.</p>
      <Button onClick={() => onStart(target || null)}>Começar hoje</Button>
    </div>
  )
}

function Details({ book, reading }: { book: Book; reading: Reading }) {
  const [expanded, setExpanded] = useState(false)
  const long = (book.synopsis?.length ?? 0) > 320
  const facts: [string, string | null][] = [
    ['Páginas', String(book.page_count)],
    ['Começou', reading.started_on && formatDay(reading.started_on)],
    reading.status === 'finished' ? ['Terminou', reading.finished_on && formatDay(reading.finished_on)] : ['Prazo', reading.target_end_on && formatDay(reading.target_end_on)],
  ]
  const extra: [string, string | number | null][] = [
    ['Editora', book.publisher],
    ['Ano', book.published_year],
    ['ISBN', book.isbn13],
  ]

  return (
    <div className="flex flex-col gap-[18px]">
      {book.synopsis && (
        <section className="flex flex-col gap-1.5">
          <h2 className="font-display text-xl font-bold">Sinopse</h2>
          <p className={`text-[15px] leading-relaxed whitespace-pre-line text-ink-body ${long && !expanded ? 'line-clamp-6' : ''}`}>{book.synopsis}</p>
          {long && (
            <button type="button" onClick={() => setExpanded(!expanded)} className="self-start text-[15px] font-semibold text-accent">
              {expanded ? 'Ler menos' : 'Ler mais'}
            </button>
          )}
        </section>
      )}
      <dl className="grid grid-cols-3 gap-2">
        {facts.map(([label, value], i) => (
          <div key={label} className={`flex flex-col gap-0.5 ${i ? 'pl-3.5' : ''}`}>
            <dt className="text-[13px] text-ink-2">{label}</dt>
            <dd className="font-display text-xl font-bold">{value ?? '–'}</dd>
          </div>
        ))}
      </dl>
      {extra.some(([, v]) => v) && (
        <dl className="flex flex-col gap-1 text-[15px]">
          {extra.map(([label, value]) =>
            value ? (
              <div key={label} className="flex gap-2">
                <dt className="w-16 text-ink-2">{label}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
      )}
      {book.subjects.length > 0 && (
        <ul aria-label="Assuntos" className="flex flex-wrap gap-2">
          {book.subjects.map((s) => (
            <li key={s} className="rounded-full bg-surface-2 px-3 py-1 text-[13px] text-ink-body">
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
