import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarClock, ChevronLeft } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { BookCover } from '../components/BookCover'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { IconButton } from '../components/IconButton'
import { PhotoButtons } from '../components/PhotoButtons'
import { useBack } from '../lib/useBack'
import { Segmented } from '../components/Segmented'
import { findSynopsis, type BookCandidate } from '../lib/books-api'
import { spineColor } from '../lib/covers'
import { db, saveMany, type PendingUpload, type Reading } from '../lib/db'
import { addPhoto } from '../lib/photos'
import { pagesPerDayPreview } from '../lib/reading'
import { clip } from '../lib/text'
import { currentUserId } from '../lib/sync'
import { useToday } from '../lib/useToday'

type Status = Exclude<Reading['status'], 'abandoned'>
const STATUS: { value: Status; label: string }[] = [
  { value: 'want', label: 'Quero ler' },
  { value: 'reading', label: 'Lendo' },
  { value: 'finished', label: 'Já li' },
]

const key = (title: string, author = '') => `${title.trim().toLowerCase()}|${author.trim().toLowerCase()}`

export function ConfirmBook() {
  // vem da busca (ou dos Parecidos, já como "Quero ler"); sem state = cadastro manual
  const candidate = useLocation().state as (BookCandidate & { status?: Status }) | null
  const navigate = useNavigate()
  const back = useBack()
  const today = useToday()

  const [title, setTitle] = useState(candidate?.title ?? '')
  const [author, setAuthor] = useState(candidate?.authors.join(', ') ?? '')
  const [pages, setPages] = useState(candidate?.pageCount ? String(candidate.pageCount) : '')
  const [status, setStatus] = useState<Status>(candidate?.status ?? 'reading')
  const [startedOn, setStartedOn] = useState(today)
  const [targetEndOn, setTargetEndOn] = useState('')
  const [finishedOn, setFinishedOn] = useState(today)
  const [addAnyway, setAddAnyway] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  // fotos tiradas antes de salvar: só viram pending_uploads quando o livro existir
  const [photos, setPhotos] = useState<Partial<Record<PendingUpload['kind'], Blob>>>({})
  const coverPreview = useMemo(() => photos.cover && URL.createObjectURL(photos.cover), [photos.cover])
  useEffect(() => () => {
    if (coverPreview) URL.revokeObjectURL(coverPreview)
  }, [coverPreview])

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
    for (const [kind, blob] of Object.entries(photos)) await addPhoto(bookId, kind as PendingUpload['kind'], blob)
    // sem foto da lombada ainda: o livro abre perguntando se ela quer tirar agora (a prateleira fica com a lombada de verdade)
    navigate(photos.spine ? `/livro/${bookId}` : `/livro/${bookId}?painel=lombada`, { replace: true })
  }

  return (
    <main className="flex flex-col gap-[18px] px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+110px)]">
      <div className="flex items-center gap-3">
        <IconButton aria-label="Voltar" onClick={back}>
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
        <h1 className="font-display text-[26px] font-bold">Adicionar à estante</h1>
      </div>

      <BookCover key={coverPreview} title={title || 'Novo livro'} url={coverPreview ?? candidate?.coverUrl} className="w-[88px] self-center" />
      <PhotoButtons taken={Object.keys(photos) as PendingUpload['kind'][]} onPhoto={(kind, blob) => setPhotos((p) => ({ ...p, [kind]: blob }))} />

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

      <Form.Group>
        <Form.Row label="Título">
          <Form.Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} required />
        </Form.Row>
        <Form.Row label="Autor">
          <Form.Input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Separe com vírgula" />
        </Form.Row>
        <Form.Row label="Páginas">
          <Form.Input
            value={pages}
            onChange={(e) => setPages(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            required
            aria-invalid={pages !== '' && !validPages}
            className="font-semibold"
          />
          <span className="text-[13px] text-ink-2">do seu exemplar</span>
        </Form.Row>
      </Form.Group>

      <Segmented label="Status" options={STATUS} value={status} onChange={setStatus} />

      {status === 'reading' && (
        <div className="flex flex-col gap-3">
          <Form.Group>
            <Form.Row label="Comecei em">
              <Form.Date value={startedOn} onChange={setStartedOn} max={today} />
            </Form.Row>
            <Form.Row label="Quero terminar até">
              <Form.Date value={targetEndOn} onChange={setTargetEndOn} min={startedOn} placeholder="Sem prazo" highlight clearLabel="Remover prazo" />
            </Form.Row>
          </Form.Group>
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
        <Form.Group>
          <Form.Row label="Terminei em">
            <Form.Date value={finishedOn} onChange={setFinishedOn} max={today} />
          </Form.Row>
        </Form.Group>
      )}
      {status === 'want' && <p className="text-[15px] leading-relaxed text-ink-body">Ele vai para a fila do Quero ler. Quando começar, você escolhe o prazo.</p>}

      {saveFailed && (
        <p role="alert" className="text-[15px] text-rose-ink">Não consegui salvar. Tente de novo.</p>
      )}

      <div className="fixed inset-x-5 bottom-[calc(env(safe-area-inset-bottom)+20px)]">
        <Button disabled={!canSave} onClick={onSave}>
          {saving ? 'Salvando…' : 'Salvar na estante'}
        </Button>
      </div>
    </main>
  )
}
