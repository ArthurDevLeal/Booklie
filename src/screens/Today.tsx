import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Flame, MessageCircleHeart, Search, Snowflake, Timer } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Amelie, EmptyState } from '../components/Amelie'
import { BookCover } from '../components/BookCover'
import { Button } from '../components/Button'
import { CountUp } from '../components/CountUp'
import { IconButton } from '../components/IconButton'
import { Notices, ShopEntry } from '../components/Notices'
import { Sheet } from '../components/Sheet'
import { coverOf } from '../lib/photos'
import { colorFor } from '../lib/covers'
import { formatLongDay, hourIn } from '../lib/day'
import { db, type Profile, type ReadingLog } from '../lib/db'
import { pickMessage } from '../lib/messages'
import { amelieSituation, currentPage, dailyGoal, percent, streak, totalLeftToday, weekDays, type WeekDay } from '../lib/reading'
import { buildShelf, byTime, lastLog, type ShelfItem } from '../lib/shelf'
import type { ShopMe } from '../lib/shop'
import { usePanel } from '../lib/usePanel'
import { useShopMe } from '../lib/useShop'
import { useToday } from '../lib/useToday'
import { ChatSheet } from './Chat'
import { LogReading } from './LogReading'
import { RateBook } from './RateBook'
import { ShareSticker } from './ShareSticker'

/** Hoje (SCREENS §2, canvas "Hoje"): "Lendo agora" sobre a capa e a gaveta com a Amelie, a semana e a fila. */
export default function Today() {
  const navigate = useNavigate()
  const today = useToday()
  const profile = useLiveQuery(() => db.profiles.toCollection().first(), [])
  const data = useLiveQuery(async () => {
    const [books, readings, logs] = await Promise.all([db.books.toArray(), db.readings.toArray(), db.reading_logs.toArray()])
    // a streak conta todos os registros, também os de leituras anteriores do mesmo livro
    return { items: buildShelf(books, readings, logs), logs: logs.filter((l) => !l.deleted_at) }
  }, [])
  const me = useShopMe()

  if (!data) return null
  const nickname = profile?.nickname ?? 'Poquela'
  if (!data.items.length) {
    return (
      <main className="flex flex-col gap-6 px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex justify-end">
          <Notices me={me} />
        </div>
        <EmptyState message={`Sua estante está vazia, ${nickname}! Vamos adicionar o primeiro?`} className="pt-10">
          <Button className="mt-2" onClick={() => navigate('/adicionar')}>
            Adicionar livro
          </Button>
        </EmptyState>
        <ShopEntry me={me} />
      </main>
    )
  }
  return <Day items={data.items} logs={data.logs} today={today} profile={profile} nickname={nickname} me={me} />
}

type DayProps = { items: ShelfItem[]; logs: ReadingLog[]; today: string; profile?: Profile; nickname: string; me?: ShopMe }

function Day({ items, logs, today, profile, nickname, me }: DayProps) {
  const navigate = useNavigate()
  const [active, setActive] = useState(0)
  // painéis `registrar` e `avaliar` com `livro={book_id}`, `sequencia` e `chat`
  const panel = usePanel()
  const panelBook = panel.param('livro')

  const reading = items.filter((i) => i.reading.status === 'reading').sort((a, b) => lastLog(b).localeCompare(lastLog(a)))
  const queue = items.filter((i) => i.reading.status === 'want').sort((a, b) => byTime(a.reading.created_at, b.reading.created_at))
  const current = reading[Math.min(active, reading.length - 1)]
  const goals = reading.map((i) => dailyGoal(i.reading, i.book.page_count, i.logs, today))
  const withGoal = goals.filter((g) => g !== null)
  const left = totalLeftToday(goals)
  const streakNow = streak(logs, today)
  const { kind, days } = amelieSituation(logs, today, hourIn(profile?.timezone ?? 'America/Sao_Paulo'), goals)
  const title = reading[0]?.book.title // o lido por último, não o do carrossel: deslizar não sorteia outra mensagem
  // sorteia de novo só quando a situação ou os números mudam, não a cada render
  const key = [kind, days, nickname, left, title].join('|')
  const [said, setSaid] = useState({ key: '', text: '' })
  if (said.key !== key) setSaid({ key, text: pickMessage(kind, { nome: nickname, dias: days || undefined, falta: left || undefined, livro: title }) })
  const ratingItem = panel.panel === 'avaliar' ? items.find((i) => i.book.id === panelBook) : undefined

  return (
    <main className="relative overflow-x-clip">
      {/* topo: a capa do livro ativo ampliada e desfocada, com véu escuro */}
      <div aria-hidden className="absolute inset-x-0 top-0 h-[440px] overflow-hidden bg-accent transition-colors duration-700 ease-out motion-reduce:transition-none" style={current && { background: current.book.spine_color ?? colorFor(current.book.title) }}>
        {/* troca de livro: a capa nova surge por cima enquanto a antiga some (cruzado, sem piscar) */}
        <AnimatePresence initial={false}>
          {current && coverOf(current.book) && (
            <motion.img
              key={current.book.id}
              src={coverOf(current.book)}
              alt=""
              decoding="async"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
              className="absolute inset-0 size-full scale-125 object-cover blur-[42px] saturate-115"
            />
          )}
        </AnimatePresence>
        <div className="absolute inset-0 bg-linear-to-b from-ink/30 via-ink/18 to-ink/40" />
      </div>

      <div className="relative flex h-[380px] flex-col gap-6 pt-[calc(env(safe-area-inset-top)+12px)] text-on-dark">
        <header className="flex items-center justify-between px-5">
          <div>
            <p className="text-sm text-on-dark/85">{formatLongDay(today)}</p>
            <h1 className="font-display text-[32px] leading-tight font-bold tracking-[-0.5px]">Lendo agora</h1>
          </div>
          <div className="flex gap-2">
            <Notices me={me} clear />
            <IconButton aria-label="Buscar livro" clear onClick={() => navigate('/adicionar')}>
              <Search size={20} aria-hidden />
            </IconButton>
          </div>
        </header>

        {reading.length ? (
          <>
            <section
              aria-label="Livros que você está lendo"
              className="flex snap-x snap-mandatory scroll-px-5 gap-3.5 overflow-x-auto px-5 [scrollbar-width:none]"
              onScroll={(e) => {
                const el = e.currentTarget
                const step = (el.firstElementChild as HTMLElement).offsetWidth + 14
                setActive(Math.round(el.scrollLeft / step))
              }}
            >
              {reading.map((item) => (
                <ReadingCard key={item.book.id} item={item} onLog={() => panel.open('registrar', { params: { livro: item.book.id } })} />
              ))}
            </section>
            {reading.length > 1 && (
              <div aria-hidden className="flex justify-center gap-1.5">
                {reading.map((item, i) => (
                  <span key={item.book.id} className={`h-1.5 rounded-full transition-[width] duration-250 ${i === active ? 'w-[18px] bg-on-dark' : 'w-1.5 bg-on-dark/45'}`} />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 px-5 pt-4 text-center">
            <Amelie className="size-20" />
            <p className="text-[17px]">Que tal começar um livro da fila?</p>
          </div>
        )}
      </div>

      {/* gaveta rosinha que sobe por cima do topo */}
      <section aria-label="Seu dia" className="relative flex flex-col gap-4 rounded-t-xl bg-bg px-5 pt-5 pb-6 shadow-[0_-12px_30px_var(--shadow-tint)]">
        <div className="flex items-center gap-3">
          <Amelie className="size-[52px] shrink-0" />
          <p className="flex-1 text-[15px] leading-snug">{said.text}</p>
          <button
            type="button"
            aria-label={`Sequência de ${streakNow.current} ${streakNow.current === 1 ? 'dia' : 'dias'}`}
            onClick={() => panel.open('sequencia')}
            className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-amber-soft pr-3 pl-2 text-base font-bold"
          >
            <Flame size={20} aria-hidden className="fill-amber text-amber-ink" />
            {streakNow.current}
          </button>
        </div>

        <ChatEntry onOpen={() => panel.open('chat')} />
        <ReadingTimeEntry bookId={current?.book.id} />
        <ShopEntry me={me} />

        <div className="flex flex-col gap-2.5 rounded-[22px] bg-surface px-3.5 py-3 shadow-[0_8px_24px_var(--shadow-tint)]">
          <ol aria-label="Sua semana" className="grid grid-cols-7 gap-1">
            {weekDays(logs, today).map((d, i) => (
              <WeekDot key={d.day} name={WEEKDAY[i]} day={d} />
            ))}
          </ol>
          {withGoal.length > 0 && <GoalBar read={withGoal.reduce((t, g) => t + g.readToday, 0)} goal={withGoal.reduce((t, g) => t + g.goal, 0)} />}
        </div>

        {queue.length > 0 && (
          <div className="flex flex-col">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-[21px] font-bold">Próximos da fila</h2>
              <Link to="/estante" state={{ tab: 'want' }} className="text-[15px] font-semibold text-accent">
                Ver todos
              </Link>
            </div>
            <ul>
              {queue.slice(0, 3).map(({ book }) => (
                <li key={book.id}>
                  <Link to={`/livro/${book.id}`} className="flex items-center gap-3.5 py-2.5">
                    <BookCover title={book.title} url={coverOf(book)} color={book.spine_color} className="w-[52px]" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-display text-[17px] font-bold">{book.title}</span>
                      <span className="truncate text-sm text-ink-2">{book.authors.join(', ')}</span>
                    </span>
                    <span className="shrink-0 text-[13px] text-ink-2">{book.page_count} págs</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* um por livro, sempre montados: o "Terminou?" e a comemoração da meta sobrevivem ao fechar o sheet */}
      {reading.map((item) => (
        <LogReading
          key={item.book.id}
          book={item.book}
          reading={item.reading}
          logs={item.logs}
          today={today}
          open={panel.panel === 'registrar' && panelBook === item.book.id}
          onClose={panel.close}
          onFinished={(cheer) => panel.open('avaliar', { params: { livro: item.book.id }, state: { cheer } })}
        />
      ))}
      <AnimatePresence>
        {ratingItem && <RateBook key={ratingItem.book.id} reading={ratingItem.reading} cheer={(panel.data as { cheer?: string } | undefined)?.cheer} onClose={panel.close} />}
      </AnimatePresence>

      <ChatSheet open={panel.panel === 'chat'} onClose={panel.close} />

      {/* aberto só pelo aviso "Leitura salva" do Registrar */}
      <ShareSticker bookId={panelBook} open={panel.panel === 'compartilhar'} onClose={panel.close} today={today} />

      <Sheet open={panel.panel === 'sequencia'} onClose={panel.close} title={`🔥 ${streakNow.current} ${streakNow.current === 1 ? 'dia seguido' : 'dias seguidos'}`}>
        <div className="flex flex-col gap-2 text-[15px] text-ink-body">
          <p>
            Maior sequência: <strong className="text-ink">{streakNow.longest} {streakNow.longest === 1 ? 'dia' : 'dias'}</strong>
          </p>
          <p>❄️ {streakNow.freezeUsedThisWeek ? 'Congelamento usado esta semana' : 'Congelamento disponível esta semana'}</p>
          <p className="text-sm text-ink-2">Um dia sem leitura por semana é perdoado e não quebra a sequência.</p>
        </div>
      </Sheet>
    </main>
  )
}

function ReadingCard({ item: { book, logs }, onLog }: { item: ShelfItem; onLog: () => void }) {
  const page = currentPage(book.page_count, logs)
  const pct = percent(page, book.page_count)
  return (
    <article className="flex w-[calc(100%-36px)] shrink-0 snap-start gap-4">
      <Link to={`/livro/${book.id}`} aria-label={`Abrir ${book.title}`} className="shrink-0">
        <BookCover title={book.title} url={coverOf(book)} color={book.spine_color} className="w-[122px] shadow-[0_16px_32px_var(--shadow-tint)]" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-1">
        <div>
          <h2 className="line-clamp-3 font-display text-2xl leading-[1.1] font-bold">{book.title}</h2>
          <p className="mt-1.5 truncate text-sm text-on-dark/85">{book.authors.join(', ')}</p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            <strong className="font-display text-xl tabular-nums">
              <CountUp value={pct} />%
            </strong>
            , faltam {book.page_count - page} páginas
          </p>
          <div aria-hidden className="h-[5px] overflow-hidden rounded-full bg-on-dark/30">
            <div className="h-full rounded-full bg-rose transition-[width] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
          </div>
          <Button variant="compact" className="mt-1" onClick={onLog}>
            Registrar leitura
          </Button>
        </div>
      </div>
    </article>
  )
}

/** Entrada do chat com a Amelie (IA): mesmo desenho dos atalhos de baixo. */
function ChatEntry({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex items-center gap-3 rounded-[22px] bg-surface px-3.5 py-3 text-left shadow-[0_8px_24px_var(--shadow-tint)]">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-rose text-rose-ink-strong">
        <MessageCircleHeart size={22} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-display text-[17px] font-bold">Conversar com a Amelie</span>
        <span className="truncate text-sm text-ink-2">Dicas de livro, sua meta e registrar páginas</span>
      </span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-2" />
    </button>
  )
}

/** Atalho para a hora da leitura (§11), com o livro que está no carrossel. Mesmo desenho do card da lojinha. */
function ReadingTimeEntry({ bookId }: { bookId?: string }) {
  return (
    <Link to={bookId ? `/leitura/${bookId}` : '/leitura'} className="flex items-center gap-3 rounded-[22px] bg-surface px-3.5 py-3 shadow-[0_8px_24px_var(--shadow-tint)]">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-rose text-rose-ink-strong">
        <Timer size={22} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-display text-[17px] font-bold">Hora da leitura</span>
        <span className="truncate text-sm text-ink-2">Timer com chuva, mar ou música</span>
      </span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-2" />
    </Link>
  )
}

const WEEKDAY = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
const STATE_LABEL: Record<WeekDay['state'], string> = { read: 'leu', today: 'hoje', frozen: 'congelado', missed: 'não leu', future: '' }
const DOT: Record<WeekDay['state'], string> = {
  read: 'bg-amber-soft',
  today: 'bg-rose',
  frozen: 'bg-surface-2',
  missed: 'bg-surface-2',
  future: 'border-[1.5px] border-dashed border-separator',
}

function WeekDot({ name, day: { state, read } }: { name: string; day: WeekDay }) {
  return (
    <li className="flex flex-col items-center gap-1">
      <span aria-hidden className={`text-xs ${state === 'today' ? 'font-bold text-accent' : 'font-medium text-ink-2'}`}>
        {name[0]}
      </span>
      <span aria-hidden className={`flex size-8 items-center justify-center rounded-full ${DOT[state]}`}>
        {state === 'frozen' ? (
          <Snowflake size={16} className="text-ink-2" />
        ) : (
          <Flame size={17} className={read ? 'fill-amber text-amber-ink' : 'text-separator'} />
        )}
      </span>
      <span className="sr-only">{[name, STATE_LABEL[state], state === 'today' && (read ? 'leu' : 'ainda não leu')].filter(Boolean).join(': ')}</span>
    </li>
  )
}

function GoalBar({ read, goal }: { read: number; goal: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <div aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent transition-[width] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${Math.min((read / goal) * 100, 100)}%` }} />
      </div>
      <span className="text-[13px] text-ink-2 tabular-nums">
        {read} de {goal} páginas hoje
      </span>
    </div>
  )
}
