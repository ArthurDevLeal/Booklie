import { CircleSlash, Pencil, Play, RotateCcw, Trash2, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Group, PrimaryButton, Row } from '../components/Form'
import { Sheet } from '../components/Sheet'
import { clip } from '../lib/text'
import { abandonReading, deleteBook, rereadBook, resumeReading, save, type Book, type Reading } from '../lib/db'

type Props = { open: boolean; onClose: () => void; book: Book; reading: Reading; today: string }

/** Menu ⋯ do detalhe (SCREENS §6.5): editar, abandonar/retomar, reler, excluir. */
export function BookMenu({ open, onClose, book, reading, today }: Props) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)

  const act = (fn: () => unknown) => async () => {
    await fn()
    onClose()
  }

  async function onDelete() {
    if (!confirm(`Apagar ${book.title} e todo o histórico?`)) return
    await deleteBook(book.id)
    navigate('/estante', { replace: true })
  }

  return (
    <>
      <Sheet open={open && !editing} onClose={onClose} title={book.title}>
        <ul className="flex flex-col">
          <Item icon={Pencil} label="Editar livro" onClick={() => setEditing(true)} />
          {reading.status === 'reading' && <Item icon={CircleSlash} label="Abandonar leitura" onClick={act(() => abandonReading(reading))} />}
          {reading.status === 'abandoned' && <Item icon={Play} label="Retomar leitura" onClick={act(() => resumeReading(reading))} />}
          {reading.status === 'finished' && <Item icon={RotateCcw} label="Reler" onClick={act(() => rereadBook(reading, today))} />}
          <Item icon={Trash2} label="Excluir livro" onClick={onDelete} danger />
        </ul>
      </Sheet>
      {editing && (
        <EditBook
          book={book}
          onClose={() => {
            setEditing(false)
            onClose()
          }}
        />
      )}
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

/** Editar os dados do livro. Mudar páginas não mexe nos registros; só a % é recalculada (PRD §4.1). */
function EditBook({ book, onClose }: { book: Book; onClose: () => void }) {
  const [title, setTitle] = useState(book.title)
  const [author, setAuthor] = useState(book.authors.join(', '))
  const [pages, setPages] = useState(String(book.page_count))
  const [publisher, setPublisher] = useState(book.publisher ?? '')
  const [year, setYear] = useState(book.published_year ? String(book.published_year) : '')
  const [synopsis, setSynopsis] = useState(book.synopsis ?? '')

  const pageCount = Number(pages)
  const validPages = Number.isInteger(pageCount) && pageCount >= 1 && pageCount <= 20000
  const valid = title.trim().length > 0 && validPages

  async function onSave() {
    await save('books', {
      ...book,
      title: clip(title.trim(), 300),
      authors: author.split(',').map((a) => a.trim()).filter(Boolean),
      page_count: pageCount,
      publisher: publisher.trim() || null,
      published_year: Number(year) || null,
      synopsis: clip(synopsis.trim(), 10000) || null,
    })
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title="Editar livro">
      <div className="flex flex-col gap-4">
        <Group>
          <Row label="Título" htmlFor="edit-title">
            <input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} className="min-w-0 flex-1 bg-transparent outline-none" />
          </Row>
          <Row label="Autor" htmlFor="edit-author">
            <input id="edit-author" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Separe com vírgula" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-2" />
          </Row>
          <Row label="Páginas" htmlFor="edit-pages">
            <input id="edit-pages" value={pages} onChange={(e) => setPages(e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-invalid={!validPages} className="min-w-0 flex-1 bg-transparent font-semibold outline-none" />
          </Row>
          <Row label="Editora" htmlFor="edit-publisher">
            <input id="edit-publisher" value={publisher} onChange={(e) => setPublisher(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none" />
          </Row>
          <Row label="Ano" htmlFor="edit-year">
            <input id="edit-year" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className="min-w-0 flex-1 bg-transparent outline-none" />
          </Row>
        </Group>
        <label className="flex flex-col gap-1.5">
          <span className="text-[15px] text-ink-2">Sinopse</span>
          <textarea value={synopsis} onChange={(e) => setSynopsis(e.target.value)} rows={5} maxLength={10000} className="rounded-[20px] bg-surface p-4 text-base leading-relaxed text-ink-body outline-none" />
        </label>
        <PrimaryButton disabled={!valid} onClick={onSave}>
          Salvar
        </PrimaryButton>
      </div>
    </Sheet>
  )
}
