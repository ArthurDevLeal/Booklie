import { useLiveQuery } from 'dexie-react-hooks'
import { Bone, Flame, MessageCircleHeart, Search, Snowflake, Timer, type LucideIcon } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Amelie, EmptyState } from '../components/Amelie'
import { Book3D } from '../components/Book3D'
import { BookCover } from '../components/BookCover'
import { Button } from '../components/Button'
import { CountUp } from '../components/CountUp'
import { IconButton } from '../components/IconButton'
import { Notices, ShopEntry } from '../components/Notices'
import { WineField } from '../components/WineField'
import { Sheet } from '../components/Sheet'
import { coverOf } from '../lib/photos'
import { formatLongDay, hourIn } from '../lib/day'
import { db, type Profile, type ReadingLog } from '../lib/db'
import { pickMessage } from '../lib/messages'
import { formatPoints } from '../lib/points'
import { amelieSituation, currentPage, dailyGoal, percent, recovery, streak, totalLeftToday, weekDays, type WeekDay } from '../lib/reading'
import { buildShelf, byTime, lastLog, type ShelfItem } from '../lib/shelf'
import { shopDetail, type ShopMe } from '../lib/shop'
import { usePanel } from '../lib/usePanel'
import { useShopMe } from '../lib/useShop'
import { useToday } from '../lib/useToday'
import { ChatSheet } from './Chat'
import { LogReading } from './LogReading'
import { RecoverDay } from './RecoverDay'
import { KindleGoal } from '../components/KindleGoal'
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
        <KindleGoal me={me} />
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
  // painéis `registrar` e `avaliar` com `livro={book_id}`, `sequencia`, `recuperar` e `chat`
  const panel = usePanel()
  const panelBook = panel.param('livro')

  const reading = items.filter((i) => i.reading.status === 'reading').sort((a, b) => lastLog(b).localeCompare(lastLog(a)))
  const queue = items.filter((i) => i.reading.status === 'want').sort((a, b) => byTime(a.reading.created_at, b.reading.created_at))
  const current = reading[Math.min(active, reading.length - 1)]
  const goals = reading.map((i) => dailyGoal(i.reading, i.book.page_count, i.logs, today))
  const withGoal = goals.filter((g) => g !== null)
  const left = totalLeftToday(goals)
  const streakNow = streak(logs, today)
  const recover = recovery(logs, today, profile?.timezone ?? 'America/Sao_Paulo')
  const canRecover = !recover.used && recover.days.length > 0 && reading.length > 0
  const { kind, days } = amelieSituation(logs, today, hourIn(profile?.timezone ?? 'America/Sao_Paulo'), goals)
  const title = reading[0]?.book.title // o lido por último, não o do carrossel: deslizar não sorteia outra mensagem
  // sorteia de novo só quando a situação ou os números mudam, não a cada render
  const key = [kind, days, nickname, left, title].join('|')
  const [said, setSaid] = useState({ key: '', text: '' })
  if (said.key !== key) setSaid({ key, text: pickMessage(kind, { nome: nickname, dias: days || undefined, falta: left || undefined, livro: title }) })
  const ratingItem = panel.panel === 'avaliar' ? items.find((i) => i.book.id === panelBook) : undefined

  const shop = shopDetail(me)

  return (
    <main className="relative overflow-x-clip">
      {/* topo em campo vinho (o pano da Amelie), com a capa do livro ativo em duotone vinho por trás */}
      <div className="relative isolate pb-14 text-on-dark">
        {/* o pano vinho vivo, puxando um pouco a cor do livro à vista; escurece embaixo para a gaveta */}
        <div aria-hidden className="absolute inset-x-0 top-0 -bottom-10 -z-10 overflow-hidden">
          <WineField tint={current?.book.spine_color} className="absolute inset-0" />
          <div className="absolute inset-0 bg-linear-to-b from-transparent from-40% to-wine-deep/90" />
        </div>

        <header className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
          <div>
            <p className="text-sm text-on-dark/80">{formatLongDay(today)}</p>
            <h1 className="font-display text-[32px] leading-tight font-bold tracking-[-0.6px]">Lendo agora</h1>
          </div>
          <div className="flex gap-2">
            <Notices me={me} clear />
            <IconButton aria-label="Buscar livro" clear onClick={() => navigate('/adicionar')}>
              <Search size={20} aria-hidden />
            </IconButton>
          </div>
        </header>

        {current ? (
          <div className="mt-6 flex flex-col gap-5">
            <section
              aria-label="Livros que você está lendo"
              // folga em cima e embaixo: o rolar de lado corta o que passa da caixa (a ponta do livro 3D que vem para frente e a sombra)
              className="-my-6 flex snap-x snap-mandatory scroll-px-5 gap-3.5 overflow-x-auto px-5 py-6 [scrollbar-width:none]"
              onScroll={(e) => {
                const el = e.currentTarget
                const step = (el.firstElementChild as HTMLElement).offsetWidth + 14
                setActive(Math.round(el.scrollLeft / step))
              }}
            >
              {reading.map((item) => (
                <ReadingCard key={item.book.id} item={item} />
              ))}
            </section>
            {reading.length > 1 && (
              <div aria-hidden className="-mt-1 flex justify-center gap-1.5">
                {reading.map((item, i) => (
                  <span key={item.book.id} className={`h-1.5 rounded-full transition-[width] duration-250 ${i === active ? 'w-[18px] bg-on-dark' : 'w-1.5 bg-on-dark/40'}`} />
                ))}
              </div>
            )}
            {/* uma ação só no topo: registra o livro que está à vista no carrossel */}
            <div className="px-5">
              <Button variant="onWine" onClick={() => panel.open('registrar', { params: { livro: current.book.id } })}>
                Registrar leitura<span className="sr-only"> de {current.book.title}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 px-5 pt-8 text-center">
            <Amelie className="size-20 ring-4 ring-on-dark/20" />
            <p className="text-[17px]">Que tal começar um livro da fila?</p>
          </div>
        )}
      </div>

      {/* gaveta que sobe por cima do vinho */}
      <section aria-label="Seu dia" className="relative -mt-6 flex flex-col gap-5 rounded-t-[32px] bg-bg px-5 pt-6 pb-6">
        <div className="flex items-end gap-2.5">
          <Amelie className="size-11 shrink-0" />
          {/* balão: a Amelie fala com ela */}
          <p className="flex-1 rounded-[20px_20px_20px_6px] bg-surface px-3.5 py-2.5 text-[15px] leading-snug text-ink-body">{said.text}</p>
        </div>

        <KindleGoal me={me} />

        <section aria-label="Meta e semana" className="flex flex-col gap-4 rounded-[28px] bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <GoalHeadline goals={withGoal.length} left={left} />
            <button
              type="button"
              aria-label={`Sequência de ${streakNow.current} ${streakNow.current === 1 ? 'dia' : 'dias'}`}
              onClick={() => panel.open('sequencia')}
              className="press flex h-10 shrink-0 items-center gap-1 rounded-full bg-amber-soft pr-3.5 pl-2.5 font-display text-lg font-bold tabular-nums"
            >
              <Flame size={20} aria-hidden className="fill-amber text-amber-ink" />
              {streakNow.current}
            </button>
          </div>
          {withGoal.length > 0 && <GoalBar read={withGoal.reduce((t, g) => t + g.readToday, 0)} goal={withGoal.reduce((t, g) => t + g.goal, 0)} />}
          <ol aria-label="Sua semana" className="grid grid-cols-7 gap-1">
            {weekDays(logs, today).map((d, i) => (
              <WeekDot key={d.day} name={WEEKDAY[i]} day={d} />
            ))}
          </ol>
          {canRecover && (
            <button type="button" onClick={() => panel.open('recuperar')} className="-mt-1 self-center text-[15px] font-semibold text-accent">
              Esqueceu de registrar um dia? Recuperar
            </button>
          )}
        </section>

        {/* atalhos em fileira de pílulas: rola de lado se não couber */}
        <nav aria-label="Atalhos" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          <Shortcut icon={MessageCircleHeart} label="Conversar com a Amelie" onClick={() => panel.open('chat')} />
          <Shortcut icon={Timer} label="Hora da leitura" to={current ? `/leitura/${current.book.id}` : '/leitura'} />
          {shop && <Shortcut icon={Bone} label="Lojinha" detail={me?.shop ? formatPoints(me.shop.balance) : undefined} warn={!!me?.shop && me.shop.balance < 0} to="/loja" title={shop} />}
        </nav>

        {queue.length > 0 && (
          <section aria-labelledby="fila" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h2 id="fila" className="font-display text-[22px] font-bold tracking-[-0.3px]">
                Próximos da fila
              </h2>
              <Link to="/estante" state={{ tab: 'want' }} className="text-[15px] font-semibold text-accent">
                Ver todos
              </Link>
            </div>
            <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
              {queue.slice(0, 8).map(({ book }) => (
                <li key={book.id} className="w-[104px] shrink-0">
                  <Link to={`/livro/${book.id}`} className="flex flex-col gap-1.5">
                    <BookCover title={book.title} url={coverOf(book)} color={book.spine_color} className="w-full" />
                    <span className="line-clamp-2 text-[13px] leading-snug font-semibold">{book.title}</span>
                    <span className="-mt-1 text-xs text-ink-2 tabular-nums">{book.page_count} páginas</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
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

      <Sheet
        open={panel.panel === 'sequencia'}
        onClose={panel.close}
        title={`${streakNow.current} ${streakNow.current === 1 ? 'dia seguido' : 'dias seguidos'}`}
        subtitle="Sua sequência de leitura"
        cover={
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-amber-soft">
            <Flame size={26} aria-hidden className="fill-amber text-amber-ink" />
          </span>
        }
      >
        <dl className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[20px] bg-bg p-3.5">
            <dt className="text-[13px] text-ink-2">Maior sequência</dt>
            <dd className="mt-1 font-display text-[28px] leading-none font-extrabold tracking-[-1px] tabular-nums">
              {streakNow.longest} <span className="text-base font-bold text-ink-2">{streakNow.longest === 1 ? 'dia' : 'dias'}</span>
            </dd>
          </div>
          <div className="rounded-[20px] bg-bg p-3.5">
            <dt className="text-[13px] text-ink-2">Congelamento</dt>
            <dd className="mt-1.5 flex items-center gap-1.5 text-[15px] font-semibold">
              <Snowflake size={18} aria-hidden className={streakNow.freezeUsedThisWeek ? 'text-ink-2' : 'text-accent'} />
              {streakNow.freezeUsedThisWeek ? 'Usado' : 'Disponível'}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-sm leading-snug text-ink-2">Um dia sem leitura por semana é perdoado e não quebra a sequência. Ele volta toda segunda.</p>
        <p className="mt-2 text-sm leading-snug text-ink-2">
          Leu e esqueceu de registrar? Você pode recuperar um dos últimos 7 dias, uma vez por semana.{' '}
          {recover.used ? 'A desta semana já foi usada.' : ''}
        </p>
        {canRecover && (
          <Button variant="compact" className="mt-4 w-full" onClick={() => panel.open('recuperar')}>
            Recuperar um dia
          </Button>
        )}
      </Sheet>
      <RecoverDay items={reading} days={recover.days} today={today} open={panel.panel === 'recuperar'} onClose={panel.close} />
    </main>
  )
}

function ReadingCard({ item: { book, logs } }: { item: ShelfItem }) {
  const page = currentPage(book.page_count, logs)
  const pct = percent(page, book.page_count)
  return (
    <article className="flex w-[calc(100%-36px)] shrink-0 snap-start gap-4">
      <Link to={`/livro/${book.id}`} aria-label={`Abrir ${book.title}`} className="shrink-0">
        <Book3D title={book.title} url={coverOf(book)} color={book.spine_color} pages={book.page_count} width={108} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div>
          <h2 className="line-clamp-2 font-display text-[22px] leading-[1.1] font-bold tracking-[-0.3px]">{book.title}</h2>
          <p className="mt-1 truncate text-sm text-on-dark/80">{book.authors.join(', ')}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          {/* o número grande: o pedaço do livro que já é dela */}
          <p className="flex items-baseline">
            <strong className="font-display text-[54px] leading-[0.9] font-extrabold tracking-[-2px] tabular-nums">
              <CountUp value={pct} />
            </strong>
            <span className="font-display text-2xl font-bold">%</span>
          </p>
          <p className="text-[13px] text-on-dark/80 tabular-nums">faltam {book.page_count - page} páginas</p>
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-on-dark/20">
            <div className="h-full rounded-full bg-bow transition-[width] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
    </article>
  )
}

/** Manchete da meta: quanto falta hoje, já feita, ou a semana quando nenhum livro tem prazo. */
function GoalHeadline({ goals, left }: { goals: number; left: number }) {
  if (!goals || left === 0) return <h2 className="pt-1.5 font-display text-[22px] font-bold tracking-[-0.3px]">{goals ? 'Meta de hoje feita' : 'Sua semana'}</h2>
  return (
    <h2 className="flex flex-col">
      <span className="font-display text-[40px] leading-none font-extrabold tracking-[-1.5px] tabular-nums">{left}</span>
      <span className="mt-1 text-[15px] text-ink-2">{left === 1 ? 'página para a meta de hoje' : 'páginas para a meta de hoje'}</span>
    </h2>
  )
}

type ShortcutProps = { icon: LucideIcon; label: string; detail?: string; warn?: boolean; title?: string } & ({ to: string; onClick?: never } | { onClick: () => void; to?: never })

/** Atalho do Hoje em pílula (conversa, timer, lojinha). */
function Shortcut({ icon: Icon, label, detail, warn, title, to, onClick }: ShortcutProps) {
  const body = (
    <>
      <span className="flex size-8 items-center justify-center rounded-full bg-rose text-accent">
        <Icon size={18} aria-hidden />
      </span>
      {label}
      {detail && <span className={`tabular-nums ${warn ? 'font-bold text-amber-ink' : 'font-medium text-ink-2'}`}>{detail}</span>}
    </>
  )
  const className = 'press flex h-12 shrink-0 items-center gap-2 rounded-full bg-surface pr-4 pl-2 text-[15px] font-semibold whitespace-nowrap'
  return to ? (
    <Link to={to} aria-label={title && `${label}: ${title}`} className={className}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
  )
}

const WEEKDAY = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
const STATE_LABEL: Record<WeekDay['state'], string> = { read: 'leu', today: 'hoje', frozen: 'congelado', missed: 'não leu', future: '' }
const DOT: Record<WeekDay['state'], string> = {
  read: 'bg-amber-soft',
  today: 'bg-surface-2 ring-2 ring-accent',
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
          <Flame size={17} className={read ? 'fill-amber text-amber-ink' : 'text-ink-2/40'} />
        )}
      </span>
      <span className="sr-only">{[name, STATE_LABEL[state], state === 'today' && (read ? 'leu' : 'ainda não leu')].filter(Boolean).join(': ')}</span>
    </li>
  )
}

function GoalBar({ read, goal }: { read: number; goal: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <div aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent transition-[width] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${Math.min((read / goal) * 100, 100)}%` }} />
      </div>
      <span className="text-[13px] text-ink-2 tabular-nums">
        {read} de {goal} páginas hoje
      </span>
    </div>
  )
}
