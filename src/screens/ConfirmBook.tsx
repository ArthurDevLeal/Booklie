import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarClock, ChevronLeft, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { BookCover } from '../components/BookCover'
import { IconButton } from '../components/IconButton'
import { useBack } from '../lib/useBack'
import { Segmented } from '../components/Segmented'
import { findSynopsis, type BookCandidate } from '../lib/books-api'
import { spineColor } from '../lib/covers'
import { formatDay } from '../lib/day'
import { db, saveMany, type Reading } from '../lib/db'
import { pagesPerDayPreview } from '../lib/reading'
import { currentUserId } from '../lib/sync'
import { useToday } from '../lib/useToday'

type Status = Exclude<Reading['status'], 'abandoned'>
const STATUS: { value: Status; label: string }[] = [
  { value: 'want', label: 'Quero ler' },
  { value: 'reading', label: 'Lendo' },
  { value: 'finished', label: 'Já li' },
]

// corta por caractere (não quebra emoji ao meio) e tira \u0000, que o Postgres recusa
const clip = (text: string, max: number) => Array.from(text.replaceAll('\u0000', '')).slice(0, max).join('')

const key = (title: string, author = '') => `${title.trim().toLowerCase()}|${author.trim().toLowerCase()}`

export function ConfirmBook() {
  // vem da busca; sem state = cadastro manual
  const candidate = useLocation().state as BookCandidate | null
  const navigate = useNavigate()
  const back = useBack()
  const today = useToday()

  const [title, setTitle] = useState(candidate?.title ?? '')
  const [author, setAuthor] = useState(candidate?.authors.join(', ') ?? '')
  const [pages, setPages] = useState(candidate?.pageCount ? String(candidate.pageCount) : '')
  const [status, setStatus] = useState<Status>('reading')
  const [startedOn, setStartedOn] = useState(today)
  const [targetEndOn, setTargetEndOn] = useState('')
  const [finishedOn, setFinishedOn] = useState(today)
  const [addAnyway, setAddAnyway] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)

  const authors = author.split(',').map((a) => a.trim()).filter(Boolean)
  const pageCount = Number(pages)
  const validPages = Number.isInteger(pageCount) && pageCount >= 1 && pageCount <= 20000
  const validDates =
    status === 'reading' ? !!startedOn && (!targetEndOn || targetEndOn >= startedOn)
    : status === 'finished' ? !!finishedOn
    : true
  const canSave = title.trim().length > 0 && validPages && validDates && !saving

  // "Esse já está na sua estante": mesmo ISBN, ou título + primeiro autor iguais
  const existing = useLiveQuery(
    () => db.books.filter((b) => !b.deleted_at && ((!!candidate?.isbn13 && b.isbn13 === candidate.isbn13) || key(b.title, b.authors[0]) === key(title, authors[0]))).first(),
    [title, author],
  )

  async function onSave() {
    setSaving(true)
    setSaveFailed(false)
    try {
      await saveBook()
    } catch (error) {
      console.error('não salvou o livro', error)
      setSaving(false)
      setSaveFailed(true)
    }
  }

  async function saveBook() {
    const [userId, synopsis, color] = await Promise.all([
      currentUserId(),
      candidate ? findSynopsis(candidate) : undefined,
      spineColor(candidate?.coverUrl, title),
    ])
    const now = new Date().toISOString()
    const bookId = crypto.randomUUID()
    // livro e leitura juntos: nunca fica livro sem leitura se o app fechar no meio
    await saveMany([
      ['books', {
        id: bookId,
        user_id: userId,
        source: candidate?.source ?? 'manual',
        source_id: candidate?.sourceId ?? null,
        isbn13: candidate?.isbn13 ?? null,
        title: clip(title.trim(), 300),
        authors,
        publisher: candidate?.publisher ?? null,
        published_year: candidate?.year ?? null,
        synopsis: synopsis ? clip(synopsis, 10000) : null,
        subjects: candidate?.subjects ?? [],
        page_count: pageCount,
        cover_url: candidate?.coverUrl ?? null,
        cover_path: null,
        spine_path: null,
        spine_color: color,
        created_at: now,
        deleted_at: null,
      }],
      ['readings', {
        id: crypto.randomUUID(),
        user_id: userId,
        book_id: bookId,
        reading_number: 1,
        status,
        started_on: status === 'reading' ? startedOn : null,
        target_end_on: status === 'reading' && targetEndOn ? targetEndOn : null,
        finished_on: status === 'finished' ? finishedOn : null,
        rating: null,
        review: null,
        created_at: now,
        deleted_at: null,
      }],
    ])
    navigate(`/livro/${bookId}`, { replace: true })
  }

  return (
    <main className="flex flex-col gap-[18px] px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+110px)]">
      <div className="flex items-center gap-3">
        <IconButton aria-label="Voltar" onClick={back}>
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
        <h1 className="font-display text-[26px] font-bold">Adicionar à estante</h1>
      </div>

      <BookCover title={title || 'Novo livro'} url={candidate?.coverUrl} className="w-[88px] self-center" />

      {existing && !addAnyway && (
        <div role="alert" className="flex flex-col gap-3 rounded-lg bg-amber-soft p-4">
          <p className="text-[15px] font-semibold">Esse já está na sua estante.</p>
          <div className="flex gap-2">
            <Link to={`/livro/${existing.id}`} replace className="flex h-10 flex-1 items-center justify-center rounded-full bg-surface text-[15px] font-semibold">
              Ver livro
            </Link>
            <button type="button" onClick={() => setAddAnyway(true)} className="h-10 flex-1 rounded-full text-[15px] font-semibold text-ink-body">
              Adicionar mesmo assim
            </button>
          </div>
        </div>
      )}

      <Group>
        <Row label="Título" htmlFor="title">
          <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} required className="min-w-0 flex-1 bg-transparent outline-none" />
        </Row>
        <Row label="Autor" htmlFor="author">
          <input id="author" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Separe com vírgula" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-2" />
        </Row>
        <Row label="Páginas" htmlFor="pages">
          <input
            id="pages"
            value={pages}
            onChange={(e) => setPages(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            required
            aria-invalid={pages !== '' && !validPages}
            className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
          />
          <span className="text-[13px] text-ink-2">do seu exemplar</span>
        </Row>
      </Group>

      <Segmented label="Status" options={STATUS} value={status} onChange={setStatus} />

      {status === 'reading' && (
        <div className="flex flex-col gap-3">
          <Group>
            <DateRow id="started" label="Comecei em" value={startedOn} onChange={setStartedOn} max={today} />
            <DateRow id="target" label="Quero terminar até" value={targetEndOn} onChange={setTargetEndOn} min={startedOn} placeholder="Sem prazo" highlight clearLabel="Remover prazo" />
          </Group>
          {!validDates && <p role="alert" className="text-[15px] text-rose-ink">{startedOn ? 'O prazo precisa ser depois do início.' : 'Escolha quando começou.'}</p>}
          {validDates && targetEndOn && validPages && (
            <p className="flex items-center gap-2 text-[15px] text-ink-body">
              <CalendarClock size={18} className="shrink-0 text-rose-ink" aria-hidden />
              <span>
                Cerca de <strong className="text-ink">{pagesPerDayPreview(pageCount, 0, targetEndOn, today)} páginas por dia</strong> para terminar no prazo
              </span>
            </p>
          )}
        </div>
      )}
      {status === 'finished' && (
        <Group>
          <DateRow id="finished" label="Terminei em" value={finishedOn} onChange={setFinishedOn} max={today} />
        </Group>
      )}
      {status === 'want' && <p className="text-[15px] leading-relaxed text-ink-body">Ele vai para a fila do Quero ler. Quando começar, você escolhe o prazo.</p>}

      {saveFailed && (
        <p role="alert" className="text-[15px] text-rose-ink">Não consegui salvar. Tente de novo.</p>
      )}

      <button
        type="button"
        disabled={!canSave}
        onClick={onSave}
        className="fixed inset-x-5 bottom-[calc(env(safe-area-inset-bottom)+20px)] h-14 rounded-full bg-rose text-lg font-bold text-rose-ink-strong shadow-[0_10px_24px_var(--shadow-tint)] disabled:opacity-50"
      >
        {saving ? 'Salvando…' : 'Salvar na estante'}
      </button>
    </main>
  )
}

// Grupo de formulário do canvas: card com linhas de 50 px separadas por linha fina
function Group({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-separator rounded-[20px] bg-surface px-4 shadow-[0_1px_0_var(--separator)]">{children}</div>
}

function Row({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex h-[50px] items-center gap-3 text-base">
      <label htmlFor={htmlFor} className="w-[72px] shrink-0 text-[15px] text-ink-2">{label}</label>
      {children}
    </div>
  )
}

type DateRowProps = {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  min?: string
  max?: string
  placeholder?: string
  highlight?: boolean
  clearLabel?: string
}

// Chip com a data por extenso; o <input type="date"> invisível por cima abre o seletor nativo do iPhone
// o seletor de data do iPhone não tem um "limpar" confiável: por isso o botão clearLabel
function DateRow({ id, label, value, onChange, min, max, placeholder, highlight, clearLabel }: DateRowProps) {
  return (
    <div className="flex h-[50px] items-center justify-between gap-2">
      <label htmlFor={id} className="text-[15px] text-ink-2">{label}</label>
      <span className="flex items-center gap-1">
        <span className={`relative flex h-8 items-center rounded-[10px] px-3 text-[15px] ${highlight && value ? 'bg-rose font-bold text-rose-ink-strong' : 'bg-surface-2'}`}>
          {value ? formatDay(value) : placeholder}
          {/* 16 px: abaixo disso o iPhone dá zoom ao focar */}
          <input id={id} type="date" value={value} min={min} max={max} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 text-base opacity-0" />
        </span>
        {clearLabel && value && (
          <button type="button" aria-label={clearLabel} onClick={() => onChange('')} className="flex size-8 items-center justify-center rounded-full text-ink-2">
            <X size={16} aria-hidden />
          </button>
        )}
      </span>
    </div>
  )
}
