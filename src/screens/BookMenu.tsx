import { CircleSlash, FolderHeart, Pencil, Play, RotateCcw, Star, Trash2, type LucideIcon } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { PhotoButtons } from '../components/PhotoButtons'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { addPhoto } from '../lib/photos'
import { clip } from '../lib/text'
import { usePanel } from '../lib/usePanel'
import { BookCollectionsSheet } from './Collections'
import { abandonReading, db, deleteBook, rereadBook, resumeReading, save, type Book, type PendingUpload, type Reading } from '../lib/db'

type Props = { book: Book; reading: Reading; today: string }

/** Menu ⋯ do detalhe (SCREENS §6.5), painel `menu`: editar (painel `editar`), abandonar/retomar, avaliar, reler, excluir. */
export function BookMenu({ book, reading, today }: Props) {
  const navigate = useNavigate()
  const panel = usePanel()

  const act = (fn: () => unknown) => async () => {
    await fn()
    panel.close()
  }

  async function onDelete() {
    if (!confirm(`Apagar ${book.title} e todo o histórico?`)) return
    await deleteBook(book.id)
    navigate('/estante', { replace: true })
  }

  return (
    <>
      <Sheet open={panel.panel === 'menu'} onClose={panel.close} title={book.title}>
        <ul className="flex flex-col">
          <Item icon={Pencil} label="Editar livro e leitura" onClick={() => panel.open('editar')} />
          <Item icon={FolderHeart} label="Coleções" onClick={() => panel.open('colecoes')} />
          {reading.status === 'reading' && <Item icon={CircleSlash} label="Abandonar leitura" onClick={act(() => abandonReading(reading))} />}
          {reading.status === 'abandoned' && <Item icon={Play} label="Retomar leitura" onClick={act(() => resumeReading(reading))} />}
          {reading.status === 'finished' && <Item icon={Star} label={reading.rating == null ? 'Avaliar' : 'Editar avaliação'} onClick={() => panel.open('avaliar')} />}
          {reading.status === 'finished' && <Item icon={RotateCcw} label="Reler" onClick={act(() => rereadBook(reading, today))} />}
          <Item icon={Trash2} label="Excluir livro" onClick={onDelete} danger />
        </ul>
      </Sheet>
      <BookCollectionsSheet open={panel.panel === 'colecoes'} onClose={panel.close} book={book} />
      <AnimatePresence>{panel.panel === 'editar' && <EditBook key="edit" book={book} reading={reading} today={today} onClose={panel.close} />}</AnimatePresence>
    </>
  )
}

function Item({ icon: Icon, label, onClick, danger }: { icon: LucideIcon; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={`flex h-14 w-full items-center gap-3.5 text-left text-[17px] ${danger ? 'text-accent' : 'text-ink'}`}>
        <Icon size={22} aria-hidden className={danger ? '' : 'text-ink-2'} />
        {label}
      </button>
    </li>
  )
}

const STATUS: { value: Reading['status']; label: string }[] = [
  { value: 'want', label: 'Quero ler' },
  { value: 'reading', label: 'Lendo' },
  { value: 'finished', label: 'Lido' },
  { value: 'abandoned', label: 'Abandonado' },
]

/**
 * Editar o livro e a leitura atual: dados do livro e também status e datas (para corrigir um livro posto em Lidos sem querer).
 * Mudar páginas não mexe nos registros; só a % é recalculada (PRD §4.1).
 */
function EditBook({ book, reading, today, onClose }: { book: Book; reading: Reading; today: string; onClose: () => void }) {
  const [status, setStatus] = useState(reading.status)
  const [startedOn, setStartedOn] = useState(reading.started_on ?? '')
  const [targetEndOn, setTargetEndOn] = useState(reading.target_end_on ?? '')
  const [finishedOn, setFinishedOn] = useState(reading.finished_on ?? today)
  const [title, setTitle] = useState(book.title)
  const [author, setAuthor] = useState(book.authors.join(', '))
  const [pages, setPages] = useState(String(book.page_count))
  const [publisher, setPublisher] = useState(book.publisher ?? '')
  const [year, setYear] = useState(book.published_year ? String(book.published_year) : '')
  const [synopsis, setSynopsis] = useState(book.synopsis ?? '')
  const [taken, setTaken] = useState<PendingUpload['kind'][]>([])

  const pageCount = Number(pages)
  const validPages = Number.isInteger(pageCount) && pageCount >= 1 && pageCount <= 20000
  const validDates = status !== 'finished' || (!!finishedOn && (!startedOn || finishedOn >= startedOn))
  const valid = title.trim().length > 0 && validPages && validDates

  async function onSave() {
    // relê: uma foto tirada aqui muda a cor da lombada e, depois do envio, o caminho da foto
    const current = (await db.books.get(book.id)) ?? book
    await save('books', {
      ...current,
      title: clip(title.trim(), 300),
      authors: author.split(',').map((a) => a.trim()).filter(Boolean),
      page_count: pageCount,
      publisher: publisher.trim() || null,
      published_year: Number(year) || null,
      synopsis: clip(synopsis.trim(), 10000) || null,
    })
    // a leitura só é gravada se algo dela mudou: datas fora do status somem (Quero ler não tem início nem fim)
    const next: Reading = {
      ...reading,
      status,
      started_on: status === 'want' ? null : startedOn || (status === 'reading' ? today : null),
      target_end_on: status === 'reading' ? targetEndOn || null : reading.target_end_on,
      finished_on: status === 'finished' ? finishedOn : null,
    }
    if (next.status !== reading.status || next.started_on !== reading.started_on || next.target_end_on !== reading.target_end_on || next.finished_on !== reading.finished_on) {
      await save('readings', next)
    }
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title="Editar livro">
      <div className="flex flex-col gap-4">
        {/* foto vale na hora (vai para a fila do sync); o Salvar é só para os campos */}
        <PhotoButtons
          taken={taken}
          onPhoto={(kind, blob) => {
            void addPhoto(book.id, kind, blob)
            setTaken((t) => [...t, kind])
          }}
        />
        <Form.Group>
          <Form.Row label="Título">
            <Form.Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} />
          </Form.Row>
          <Form.Row label="Autor">
            <Form.Input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Separe com vírgula" />
          </Form.Row>
          <Form.Row label="Páginas">
            <Form.Input value={pages} onChange={(e) => setPages(e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-invalid={!validPages} className="font-semibold" />
          </Form.Row>
          <Form.Row label="Editora">
            <Form.Input value={publisher} onChange={(e) => setPublisher(e.target.value)} />
          </Form.Row>
          <Form.Row label="Ano">
            <Form.Input value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" />
          </Form.Row>
        </Form.Group>
        <div className="flex flex-col gap-2">
          <h3 className="px-1 text-[13px] font-semibold text-ink-2">Leitura</h3>
          <Segmented label="Status da leitura" options={STATUS} value={status} onChange={setStatus} small />
          {status !== 'want' && (
            <Form.Group>
              {status !== 'abandoned' && (
                <Form.Row label="Comecei em">
                  <Form.Date value={startedOn} onChange={setStartedOn} max={today} placeholder="Sem data" />
                </Form.Row>
              )}
              {status === 'reading' && (
                <Form.Row label="Terminar até">
                  <Form.Date value={targetEndOn} onChange={setTargetEndOn} min={startedOn || undefined} placeholder="Sem prazo" highlight clearLabel="Remover prazo" />
                </Form.Row>
              )}
              {status === 'finished' && (
                <Form.Row label="Terminei em">
                  <Form.Date value={finishedOn} onChange={setFinishedOn} max={today} />
                </Form.Row>
              )}
            </Form.Group>
          )}
        </div>
        <Form.TextArea label="Sinopse" value={synopsis} onChange={(e) => setSynopsis(e.target.value)} rows={5} maxLength={10000} />
        <Button disabled={!valid} onClick={onSave}>
          Salvar
        </Button>
      </div>
    </Sheet>
  )
}
