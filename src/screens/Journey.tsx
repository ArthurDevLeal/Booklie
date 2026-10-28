import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft } from 'lucide-react'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { BookCover } from '../components/BookCover'
import { IconButton } from '../components/IconButton'
import { Stars } from '../components/Stars'
import { db, type Book, type Reading } from '../lib/db'
import { useBack } from '../lib/useBack'

type Entry = { book: Book; reading: Reading & { finished_on: string } }

const month = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const at = (day: string) => Date.parse(`${day}T00:00:00Z`)

/** Minha jornada (SCREENS §5.1): toda leitura terminada, releituras inclusas, da mais recente à mais antiga. */
export default function Journey() {
  const back = useBack()
  const entries = useLiveQuery(async () => {
    const [books, readings] = await Promise.all([db.books.toArray(), db.readings.toArray()])
    const byId = new Map(books.filter((b) => !b.deleted_at).map((b) => [b.id, b]))
    return readings
      .filter((r): r is Entry['reading'] => !r.deleted_at && r.status === 'finished' && !!r.finished_on && byId.has(r.book_id))
      .map((reading) => ({ reading, book: byId.get(reading.book_id)! }))
      .sort((a, b) => b.reading.finished_on.localeCompare(a.reading.finished_on))
  }, [])

  if (!entries) return null
  const first = entries.at(-1)?.reading.finished_on

  return (
    <main className="relative overflow-x-clip px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-10">
      <div aria-hidden className="pointer-events-none absolute -top-28 -right-24 h-70 w-80 rounded-full bg-rose/70 blur-[60px]" />
      <div className="relative flex flex-col gap-3.5">
        <IconButton aria-label="Voltar para a estante" onClick={back}>
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
        <div>
          <h1 className="font-display text-[34px] leading-tight font-bold tracking-[-0.5px]">Minha jornada</h1>
          {first && (
            <p className="mt-1 text-[15px] text-ink-body">
              {entries.length === 1 ? '1 livro lido' : `${entries.length} livros lidos`} desde {monthYear.format(at(first))}
            </p>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center gap-3 pt-14 text-center">
          <img src="/amelie.png" alt="" className="size-20 rounded-full object-cover" />
          <p className="text-[17px] text-ink-body">Quando você terminar o primeiro livro, a sua jornada começa aqui.</p>
        </div>
      ) : (
        <ol aria-label="Livros lidos, do mais recente ao mais antigo" className="relative mt-8">
          {entries.map(({ book, reading }, i) => {
            const year = reading.finished_on.slice(0, 4)
            const newYear = year !== entries[i - 1]?.reading.finished_on.slice(0, 4)
            return (
              <Fragment key={reading.id}>
                {newYear && (
                  <li className="grid grid-cols-[22px_40px_minmax(0,1fr)] gap-x-2.5">
                    <Rail>
                      <span className="relative mt-1.5 size-2.5 rounded-full bg-accent" />
                    </Rail>
                    <h2 className="col-span-2 mb-3 font-display text-xl font-bold text-accent">{year}</h2>
                  </li>
                )}
                <li className="grid grid-cols-[22px_40px_minmax(0,1fr)] gap-x-2.5">
                  <Rail>
                    <span className="relative mt-7 size-4 rounded-full border-4 border-rose bg-surface" />
                  </Rail>
                  <span className="flex flex-col items-center pt-5">
                    <span className="font-display text-[22px] leading-none font-bold">{reading.finished_on.slice(8)}</span>
                    <span className="text-xs text-ink-2">{month.format(at(reading.finished_on)).replace('.', '')}</span>
                  </span>
                  <Link to={`/livro/${book.id}`} className="mb-3 flex gap-3 rounded-[20px] bg-surface p-3 shadow-[0_8px_24px_var(--shadow-tint)]">
                    <BookCover title={book.title} url={book.cover_url} color={book.spine_color} className="w-[52px]" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-display text-[17px] font-bold">{book.title}</span>
                        {reading.reading_number >= 2 && (
                          <span className="shrink-0 rounded-lg bg-rose px-1.5 text-[11px] font-bold text-rose-ink-strong">{reading.reading_number}x</span>
                        )}
                      </span>
                      <span className="truncate text-[13px] text-ink-2">{book.authors.join(', ')}</span>
                      {reading.rating != null && <Stars rating={reading.rating} />}
                      {reading.review && <span className="line-clamp-2 font-display text-sm leading-snug text-ink-body">{reading.review}</span>}
                    </span>
                  </Link>
                </li>
              </Fragment>
            )
          })}
        </ol>
      )}
    </main>
  )
}

// trilho vertical pastel da timeline, com o marco por cima
function Rail({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden className="relative flex justify-center">
      <span className="absolute inset-y-0 w-0.5 bg-rose" />
      {children}
    </div>
  )
}
