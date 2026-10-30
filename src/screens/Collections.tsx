import { Check, ChevronLeft, Pencil, Plus } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { EmptyState } from '../components/Amelie'
import { BookCover } from '../components/BookCover'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { IconButton } from '../components/IconButton'
import { SearchField } from '../components/SearchField'
import { Sheet } from '../components/Sheet'
import { createCollection, MAX_NAME, renameCollection, toggleBook, useCollections } from '../lib/collections'
import { colorFor } from '../lib/covers'
import { remove, type Book, type Collection } from '../lib/db'
import { coverOf } from '../lib/photos'
import { alive, matches, useShelf, type ShelfItem } from '../lib/shelf'
import { useBack } from '../lib/useBack'
import { usePanel } from '../lib/usePanel'

const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`)

/** Livros da coleção na ordem dela, só os que ainda estão na estante. */
function booksOf(c: Collection, shelf: ShelfItem[]): Book[] {
  const byId = new Map(shelf.map((i) => [i.book.id, i.book]))
  return alive(c.book_ids, new Set(byId.keys())).map((id) => byId.get(id)!)
}

/** Fundo do card puxado da cor da primeira capa: cada coleção ganha o tom dos próprios livros, sem paleta inventada. */
const tintOf = (books: Book[]): CSSProperties | undefined => {
  const first = books[0]
  if (!first) return undefined
  return { background: `color-mix(in srgb, ${first.spine_color ?? colorFor(first.title)} 20%, var(--surface))` }
}

/** Coleções (`/colecoes`): um card por coleção com o mosaico das 4 primeiras capas e a contagem. */
export default function Collections() {
  const back = useBack()
  const navigate = useNavigate()
  const panel = usePanel()
  const collections = useCollections()
  const shelf = useShelf()
  if (!collections || !shelf) return null

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-10">
      <div className="flex items-center justify-between">
        <IconButton aria-label="Voltar para a estante" onClick={back}>
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
        <IconButton aria-label="Nova coleção" onClick={() => panel.open('nova-colecao')}>
          <Plus size={22} aria-hidden />
        </IconButton>
      </div>
      <h1 className="mt-3.5 font-display text-[34px] leading-tight font-bold tracking-[-0.5px]">Coleções</h1>

      {collections.length === 0 ? (
        <EmptyState message="Junte seus livros do seu jeito: terror, romance, os que te fizeram chorar…" className="pt-14">
          <Button variant="compact" className="mt-2 w-auto! px-6" onClick={() => panel.open('nova-colecao')}>
            Criar coleção
          </Button>
        </EmptyState>
      ) : (
        <ul className="mt-5 flex flex-col gap-4">
          {collections.map((c) => {
            const books = booksOf(c, shelf)
            const authors = new Set(books.flatMap((b) => b.authors)).size
            return (
              <li key={c.id}>
                <Link
                  to={`/colecao/${c.id}`}
                  style={tintOf(books)}
                  className="press flex gap-4 rounded-[24px] bg-surface p-3 shadow-[0_8px_24px_var(--shadow-tint)]"
                >
                  <Mosaic books={books} />
                  <span className="flex min-w-0 flex-1 flex-col py-1 pr-1">
                    <span className="line-clamp-2 font-display text-[21px] leading-tight font-bold text-balance">{c.name}</span>
                    {authors > 0 && <span className="mt-1 text-[13px] text-ink-2">{count(authors, 'autor', 'autores')}</span>}
                    <span className="mt-auto flex items-baseline justify-end gap-1.5">
                      <span className="font-display text-[44px] leading-none font-bold tabular-nums">{books.length}</span>
                      <span className="text-sm text-ink-2">{books.length === 1 ? 'livro' : 'livros'}</span>
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <NameSheet
        open={panel.panel === 'nova-colecao'}
        onClose={panel.close}
        title="Nova coleção"
        action="Criar"
        onSave={async (name) => {
          const c = await createCollection(name)
          // troca o painel pela coleção nova já com a lista de livros aberta; o voltar leva para cá
          navigate(`/colecao/${c.id}?painel=livros`, { replace: true })
        }}
      />
    </main>
  )
}

/** Detalhe da coleção (`/colecao/:id`): capas em grade, adicionar livros, renomear e apagar. */
export function CollectionDetail() {
  const { collectionId } = useParams()
  const back = useBack()
  const panel = usePanel()
  const collections = useCollections()
  const shelf = useShelf()
  if (!collections || !shelf) return null
  const c = collections.find((x) => x.id === collectionId)
  if (!c) return <EmptyState message="Essa coleção não existe mais." className="pt-[30vh]" />
  const books = booksOf(c, shelf)

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-10">
      <div className="flex items-center justify-between">
        <IconButton aria-label="Voltar para as coleções" onClick={back}>
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
        <IconButton aria-label="Editar coleção" onClick={() => panel.open('editar-colecao')}>
          <Pencil size={20} aria-hidden />
        </IconButton>
      </div>
      <h1 className="mt-3.5 font-display text-[34px] leading-tight font-bold tracking-[-0.5px] text-balance">{c.name}</h1>
      <p className="mt-1 text-[15px] text-ink-body">{count(books.length, 'livro', 'livros')}</p>

      <button
        type="button"
        onClick={() => panel.open('livros')}
        className="press mt-4 flex h-9 items-center gap-1.5 rounded-full border border-rose bg-surface pr-3.5 pl-2.5 text-sm font-bold text-rose-ink-strong"
      >
        <Plus size={18} aria-hidden />
        {books.length ? 'Adicionar ou tirar livros' : 'Adicionar livros'}
      </button>

      {books.length === 0 ? (
        <EmptyState message="Ainda não tem livro aqui." className="pt-12" />
      ) : (
        <ul className="mt-6 grid grid-cols-3 gap-x-3 gap-y-5">
          {books.map((b) => (
            <li key={b.id}>
              <Link to={`/livro/${b.id}`} className="flex flex-col gap-1.5">
                <BookCover title={b.title} url={coverOf(b)} color={b.spine_color} className="w-full" />
                <span className="line-clamp-2 text-[13px] leading-snug font-semibold">{b.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <BookPicker open={panel.panel === 'livros'} onClose={panel.close} collection={c} shelf={shelf} />
      <NameSheet
        open={panel.panel === 'editar-colecao'}
        onClose={panel.close}
        title="Editar coleção"
        action="Salvar"
        initial={c.name}
        onSave={async (name) => {
          await renameCollection(c, name)
          panel.close()
        }}
        onDelete={async () => {
          if (!confirm(`Apagar a coleção ${c.name}? Os livros continuam na estante.`)) return
          await remove('collections', c.id)
          back()
        }}
      />
    </main>
  )
}

/** 2×2 das primeiras capas; casa vazia fica no tom do trilho. */
function Mosaic({ books }: { books: Book[] }) {
  return (
    <span aria-hidden className="grid w-[112px] shrink-0 grid-cols-2 gap-0.5 overflow-hidden rounded-[14px]">
      {[0, 1, 2, 3].map((i) => {
        const b = books[i]
        return b ? (
          <BookCover key={b.id} title={b.title} url={coverOf(b)} color={b.spine_color} className="w-full rounded-none! shadow-none!" />
        ) : (
          <span key={i} className="aspect-[2/3] bg-surface-2" />
        )
      })}
    </span>
  )
}

/** Nome da coleção: criar e editar usam o mesmo painel; editar ganha o Apagar. */
function NameSheet(props: {
  open: boolean
  onClose: () => void
  title: string
  action: string
  initial?: string
  onSave: (name: string) => Promise<void>
  onDelete?: () => void
}) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.title}>
      <NameForm {...props} />
    </Sheet>
  )
}

// separado: o campo nasce com o nome atual a cada abertura
function NameForm({ action, initial = '', onSave, onDelete }: { action: string; initial?: string; onSave: (name: string) => Promise<void>; onDelete?: () => void }) {
  const [name, setName] = useState(initial)
  const [busy, setBusy] = useState(false)
  const valid = name.trim().length > 0

  async function submit() {
    if (!valid || busy) return
    setBusy(true)
    try {
      await onSave(name)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <Form.Group className="bg-bg">
        <Form.Row label="Nome">
          <Form.Input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} placeholder="Terror, romance, favoritos…" enterKeyHint="done" />
        </Form.Row>
      </Form.Group>
      <Button type="submit" disabled={!valid || busy}>
        {action}
      </Button>
      {onDelete && (
        <Button variant="text" onClick={onDelete}>
          Apagar coleção
        </Button>
      )}
    </form>
  )
}

/** Marcar os livros da coleção: cada toque grava na hora (sem Salvar), como as fotos no Editar livro. */
function BookPicker({ open, onClose, collection, shelf }: { open: boolean; onClose: () => void; collection: Collection; shelf: ShelfItem[] }) {
  const [term, setTerm] = useState('')
  const inside = new Set(collection.book_ids)
  const items = shelf
    .filter((i) => !term || matches(i.book, term))
    .sort((a, b) => Number(inside.has(b.book.id)) - Number(inside.has(a.book.id)) || a.book.title.localeCompare(b.book.title, 'pt-BR'))

  return (
    <Sheet open={open} onClose={onClose} title={collection.name} subtitle={count(alive(collection.book_ids, new Set(shelf.map((i) => i.book.id))).length, 'livro', 'livros')}>
      <div className="flex flex-col gap-3">
        <SearchField label="Buscar por título ou autor" value={term} onChange={setTerm} placeholder="Título ou autor" onClear={() => setTerm('')} clearLabel="Limpar busca" />
        {items.length === 0 ? (
          <p className="py-8 text-center text-[15px] text-ink-2">{term ? `Nenhum livro com “${term.trim()}”` : 'A estante ainda está vazia.'}</p>
        ) : (
          <ul className="divide-y divide-separator">
            {items.map(({ book }) => (
              <li key={book.id}>
                <PickRow book={book} on={inside.has(book.id)} onToggle={() => void toggleBook(collection.id, book.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}

function PickRow({ book, on, onToggle }: { book: Book; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onToggle} className="flex w-full items-center gap-3 py-2.5 text-left">
      <BookCover title={book.title} url={coverOf(book)} color={book.spine_color} className="w-10" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-semibold">{book.title}</span>
        <span className="truncate text-[13px] text-ink-2">{book.authors.join(', ')}</span>
      </span>
      <CheckDot on={on} />
    </button>
  )
}

const CheckDot = ({ on }: { on: boolean }) => (
  <span
    aria-hidden
    className={`flex size-7 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${on ? 'bg-rose text-rose-ink-strong' : 'border-2 border-separator'}`}
  >
    {on && <Check size={16} strokeWidth={3} />}
  </span>
)

/** Painel `colecoes` do menu ⋯ do livro: marcar em quais coleções ele está, ou criar uma nova já com ele. */
export function BookCollectionsSheet({ open, onClose, book }: { open: boolean; onClose: () => void; book: Book }) {
  const collections = useCollections()
  const [name, setName] = useState('')

  async function create() {
    if (!name.trim()) return
    await createCollection(name, [book.id])
    setName('')
  }

  return (
    <Sheet open={open} onClose={onClose} title="Coleções" subtitle={book.title}>
      <div className="flex flex-col gap-4">
        {!!collections?.length && (
          <ul className="divide-y divide-separator">
            {collections.map((c) => {
              const on = c.book_ids.includes(book.id)
              return (
                <li key={c.id}>
                  <button type="button" aria-pressed={on} onClick={() => void toggleBook(c.id, book.id)} className="flex h-14 w-full items-center gap-3 text-left text-[17px]">
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    <CheckDot on={on} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void create()
          }}
        >
          <Form.Group className="flex-1 bg-bg">
            <Form.Row label="Nova">
              <Form.Input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} placeholder="Nome da coleção" enterKeyHint="done" />
            </Form.Row>
          </Form.Group>
          <IconButton type="submit" aria-label="Criar coleção com este livro" disabled={!name.trim()} className="disabled:opacity-50">
            <Plus size={22} aria-hidden />
          </IconButton>
        </form>
      </div>
    </Sheet>
  )
}
