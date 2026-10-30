import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ChevronRight, Flame, Snowflake } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Amelie } from '../components/Amelie'
import { BookCover } from '../components/BookCover'
import { Stars } from '../components/Stars'
import { formatDay } from '../lib/day'
import { db } from '../lib/db'
import { coverOf } from '../lib/photos'
import { streak, yearCalendar, yearTotals, type CalendarDay } from '../lib/reading'
import { useToday } from '../lib/useToday'

// escala do calendário (DESIGN §2): surface-2 e rose-ink a 25/50/75/100%
const HEAT = ['bg-surface-2', 'bg-rose-ink/25', 'bg-rose-ink/50', 'bg-rose-ink/75', 'bg-rose-ink']
const WEEKDAY_LETTERS = ['S', '', 'Q', '', 'S', '', 'D']

const pagesLabel = (n: number) => `${n} ${n === 1 ? 'página' : 'páginas'}`

/** Estatísticas (SCREENS §8, canvas "Estatísticas"): totais do ano, calendário de dias lidos e os lidos no ano. */
export default function Stats() {
  const today = useToday()
  const thisYear = Number(today.slice(0, 4))
  const [year, setYear] = useState(thisYear)
  const data = useLiveQuery(async () => {
    const [books, readings, logs] = await Promise.all([db.books.toArray(), db.readings.toArray(), db.reading_logs.toArray()])
    return { books: new Map(books.filter((b) => !b.deleted_at).map((b) => [b.id, b])), readings: readings.filter((r) => !r.deleted_at), logs }
  }, [])
  if (!data) return null

  const { books, readings, logs } = data
  const totals = yearTotals(readings, logs, year)
  const streakNow = streak(logs, today)
  // anos com algum dado, até o atual
  const firstYear = Math.min(thisYear, ...[...logs.map((l) => l.logged_on), ...readings.map((r) => r.finished_on ?? '')].filter(Boolean).map((d) => Number(d.slice(0, 4))))
  const years = Array.from({ length: thisYear - firstYear + 1 }, (_, i) => thisYear - i)
  const finished = readings
    .filter((r) => r.status === 'finished' && r.finished_on?.startsWith(`${year}-`) && books.has(r.book_id))
    .sort((a, b) => b.finished_on!.localeCompare(a.finished_on!))

  return (
    <main className="flex flex-col gap-4 px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+110px)]">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-[34px] leading-tight font-bold tracking-[-0.4px]">Estatísticas</h1>
        <label className="glass press relative flex h-[38px] items-center gap-1 rounded-full pr-3 pl-3.5 text-[15px] font-semibold">
          {year}
          <ChevronDown size={16} aria-hidden />
          {/* select nativo invisível por cima: no iPhone abre a roda do sistema */}
          <select aria-label="Escolher ano" value={year} onChange={(e) => setYear(Number(e.target.value))} className="absolute inset-0 text-base opacity-0">
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      {(totals.books > 0 || totals.pages > 0) && (
        <Link to={`/retrospectiva/${year}`} className="press flex items-center gap-3.5 overflow-hidden rounded-3xl bg-wine bg-[radial-gradient(90%_140%_at_100%_0%,color-mix(in_srgb,var(--bow)_35%,transparent),transparent_70%)] p-3.5 pr-4 text-on-wine shadow-[0_10px_24px_var(--shadow-wine)]">
          <Amelie className="size-12 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-display text-lg leading-tight font-bold">Seu {year} em livros</span>
            <span className="text-sm opacity-85">{year === thisYear ? 'A retrospectiva até agora' : 'A retrospectiva do ano'}</span>
          </span>
          <ChevronRight size={22} aria-hidden />
        </Link>
      )}

      <dl className="grid grid-cols-2 overflow-hidden rounded-3xl bg-surface shadow-[0_8px_24px_var(--shadow-tint)]">
        <Tile label="Livros lidos">{totals.books}</Tile>
        <Tile label="Páginas lidas">{totals.pages.toLocaleString('pt-BR')}</Tile>
        <Tile label="Sequência atual">
          {streakNow.current}
          <Flame size={24} aria-hidden className="fill-amber text-amber-ink" />
        </Tile>
        <Tile label="Maior sequência">{streakNow.longest}</Tile>
      </dl>

      <Calendar key={year} weeks={yearCalendar(logs, today, year)} year={year} />

      <section className="flex flex-col gap-2.5">
        <h2 className="font-display text-[21px] font-bold">Lidos em {year}</h2>
        {finished.length === 0 ? (
          <p className="text-[15px] text-ink-2">Nenhum livro terminado em {year} ainda.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-x-3 gap-y-5">
            {finished.map((r) => {
              const book = books.get(r.book_id)!
              return (
                <li key={r.id}>
                  <Link to={`/livro/${book.id}`} className="flex flex-col gap-1.5">
                    <BookCover title={book.title} url={coverOf(book)} color={book.spine_color} className="w-full" />
                    <span className="line-clamp-2 text-[13px] leading-snug font-semibold">{book.title}</span>
                    {r.rating != null && <Stars rating={r.rating} />}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3.5">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="mt-1 flex items-center gap-1.5 font-display text-[40px] leading-none font-extrabold tracking-[-1px] tabular-nums">{children}</dd>
    </div>
  )
}

/** Calendário estilo GitHub: rola na horizontal e abre no fim (hoje). Tocar num dia mostra as páginas dele. */
function Calendar({ weeks, year }: { weeks: CalendarDay[][]; year: number }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [picked, setPicked] = useState<CalendarDay | null>(null)
  useLayoutEffect(() => {
    // abre em hoje: no ano atual, a última semana com dia já vivido
    const el = scroller.current!
    const lastPast = weeks.findLastIndex((w) => w.some((d) => d.inYear && !d.future))
    el.scrollLeft = (lastPast + 1) * 15 - el.clientWidth
  }, [weeks])

  return (
    <section aria-label="Dias de leitura" className="flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-[0_10px_30px_var(--shadow-tint)]">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-[19px] font-bold">Dias de leitura</h2>
        <span aria-live="polite" className="text-[13px] text-ink-2">
          {picked ? `${formatDay(picked.day)} · ${pagesLabel(picked.pages)}${picked.frozen ? ' · congelado' : ''}` : `em ${year}`}
        </span>
      </div>
      <div className="flex gap-2">
        <div aria-hidden className="grid grid-rows-[repeat(7,12px)] gap-y-[3px] text-[10px] leading-3 text-ink-2">
          {WEEKDAY_LETTERS.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
        <div ref={scroller} className="-my-1 overflow-x-auto py-1 [scrollbar-width:none]">
          <div className="grid w-max auto-cols-[12px] grid-flow-col grid-rows-[repeat(7,12px)] gap-[3px]">
            {weeks.flat().map((d) =>
              !d.inYear || d.future ? (
                <span key={d.day} aria-hidden />
              ) : (
                <button
                  key={d.day}
                  type="button"
                  aria-label={`${formatDay(d.day)}: ${pagesLabel(d.pages)}${d.frozen ? ', congelado' : ''}`}
                  aria-pressed={picked?.day === d.day}
                  onClick={() => setPicked(picked?.day === d.day ? null : d)}
                  className={`flex items-center justify-center rounded-[3px] ${d.frozen && !d.pages ? 'border-[1.5px] border-dashed border-ink-2/60' : HEAT[d.level]} ${picked?.day === d.day ? 'outline-2 outline-offset-1 outline-ink' : ''}`}
                >
                  {d.frozen && !d.pages && <Snowflake size={7} aria-hidden className="text-ink-2" />}
                </button>
              ),
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between text-xs text-ink-2">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] border-[1.5px] border-dashed border-ink-2/60" />
          dia congelado
        </span>
        <span className="flex items-center gap-1">
          menos
          {HEAT.map((c) => (
            <span key={c} className={`size-3 rounded-[3px] ${c}`} />
          ))}
          mais
        </span>
      </div>
    </section>
  )
}
