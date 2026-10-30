import {
  Award,
  Bone,
  BookOpen,
  BookOpenCheck,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  Clock,
  Dumbbell,
  Files,
  Flame,
  FolderHeart,
  Library,
  Lock,
  Quote,
  Repeat,
  Trophy,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { IconButton } from '../components/IconButton'
import { ProgressBar } from '../components/ProgressBar'
import { Sheet } from '../components/Sheet'
import { BADGES, challenges, REWARD, summarize, type BadgeIcon, type Challenge } from '../lib/achievements'
import { diffDays, formatDay } from '../lib/day'
import { db, save } from '../lib/db'
import { useAchievementData } from '../lib/useAchievements'
import { useBack } from '../lib/useBack'
import { usePanel } from '../lib/usePanel'

const ICONS: Record<BadgeIcon, LucideIcon> = {
  book: BookOpenCheck,
  books: BookOpen,
  library: Library,
  flame: Flame,
  pages: Files,
  weight: Dumbbell,
  repeat: Repeat,
  quote: Quote,
  folder: FolderHeart,
  clock: Clock,
}
const CHALLENGE_ICON: Record<Challenge['kind'], LucideIcon> = { week: CalendarDays, month: CalendarRange, year: Trophy }

const number = new Intl.NumberFormat('pt-BR')

/** Conquistas (`/conquistas`): desafios da semana, do mês e do ano, e a parede de selos. Cada um paga biscoitinhos uma vez. */
export default function Achievements() {
  const back = useBack()
  const panel = usePanel()
  const data = useAchievementData()
  if (!data) return null

  const summary = summarize(data)
  const list = challenges(data)
  const got = BADGES.filter((b) => b.value(summary) >= b.goal).length

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-12">
      <IconButton aria-label="Voltar" onClick={back}>
        <ChevronLeft size={24} aria-hidden />
      </IconButton>
      <h1 className="mt-3.5 font-display text-[34px] leading-tight font-bold tracking-[-0.5px]">Conquistas</h1>
      <p className="mt-1 text-[15px] text-ink-body">
        {got} de {BADGES.length} selos
      </p>

      <section aria-labelledby="desafios" className="mt-8 flex flex-col gap-3">
        <h2 id="desafios" className="font-display text-[22px] font-bold">
          Desafios
        </h2>
        {list.map((c) => (
          <ChallengeCard key={c.key} challenge={c} today={data.today} onPickGoal={() => panel.open('meta-ano')} />
        ))}
      </section>

      <section aria-labelledby="selos" className="mt-10 flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 id="selos" className="font-display text-[22px] font-bold">
            Selos
          </h2>
          <span className="flex items-center gap-1 text-sm text-ink-2">
            <Bone size={14} aria-hidden />+{REWARD.badge} cada
          </span>
        </div>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-6">
          {BADGES.map((b) => {
            const value = Math.min(b.value(summary), b.goal)
            const on = value >= b.goal
            const Icon = on ? ICONS[b.icon] : Lock
            return (
              <li key={b.id} className="flex flex-col items-center gap-2 text-center">
                <span
                  className={`relative flex size-[76px] items-center justify-center rounded-full ${
                    on ? 'bg-rose text-rose-ink-strong shadow-[inset_0_1px_0_var(--glass-shine),0_10px_22px_var(--shadow-tint)]' : 'bg-surface-2 text-ink-2'
                  }`}
                >
                  <Icon size={on ? 32 : 22} strokeWidth={on ? 2 : 1.75} aria-hidden />
                  {!on && b.goal > 1 && value > 0 && (
                    // anel de quanto falta, só nos que contam (5 livros, 30 dias…)
                    <svg aria-hidden viewBox="0 0 76 76" className="absolute inset-0 -rotate-90">
                      <circle cx="38" cy="38" r="35" fill="none" stroke="var(--rose-ink)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(value / b.goal) * 220} 220`} />
                    </svg>
                  )}
                </span>
                <span className="flex flex-col">
                  <span className={`text-[13px] leading-tight font-bold ${on ? '' : 'text-ink-body'}`}>{b.title}</span>
                  <span className="mt-0.5 text-xs leading-tight text-ink-2">
                    {on ? 'Conquistado' : b.goal > 1 ? `${number.format(value)} de ${number.format(b.goal)}` : b.hint}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <YearGoalSheet open={panel.panel === 'meta-ano'} onClose={panel.close} current={data.profile?.year_goal ?? null} year={data.today.slice(0, 4)} />
    </main>
  )
}

function ChallengeCard({ challenge: c, today, onPickGoal }: { challenge: Challenge; today: string; onPickGoal: () => void }) {
  const Icon = CHALLENGE_ICON[c.kind]
  const left = diffDays(c.endsOn, today)
  const ends = c.done ? 'Feito!' : left === 0 ? 'Termina hoje' : left === 1 ? 'Termina amanhã' : `Até ${formatDay(c.endsOn)}`
  const pct = c.goal ? Math.min(Math.floor((c.value / c.goal) * 100), 100) : 0

  return (
    <div className={`flex items-center gap-3.5 rounded-[20px] p-4 shadow-[0_8px_24px_var(--shadow-tint)] ${c.done ? 'bg-rose' : 'bg-surface'}`}>
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${c.done ? 'bg-surface text-rose-ink-strong' : 'bg-rose text-rose-ink-strong'}`}>
        {c.done ? <Check size={22} strokeWidth={2.5} aria-hidden /> : <Icon size={20} aria-hidden />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`font-display text-[17px] leading-tight font-bold ${c.done ? 'text-rose-ink-strong' : ''}`}>{c.title}</span>
          <span className={`flex shrink-0 items-center gap-1 text-[13px] font-bold ${c.done ? 'text-rose-ink-strong' : 'text-accent'}`}>
            <Bone size={13} aria-hidden />+{number.format(REWARD[c.kind])}
          </span>
        </span>
        {c.goal ? (
          <>
            <ProgressBar value={pct} className={c.done ? 'bg-surface' : ''} />
            <span className={`flex justify-between text-[13px] ${c.done ? 'text-rose-ink-strong' : 'text-ink-2'}`}>
              <span className="tabular-nums">
                {Math.min(c.value, c.goal)} de {c.goal}
                {c.kind === 'week' ? ' dias' : ' livros'}
              </span>
              <span>{ends}</span>
            </span>
          </>
        ) : (
          <button type="button" onClick={onPickGoal} className="self-start text-[15px] font-semibold text-accent">
            Escolher quantos livros ler este ano
          </button>
        )}
        {c.kind === 'year' && c.goal && !c.done && (
          <button type="button" onClick={onPickGoal} className="self-start text-[13px] font-semibold text-accent">
            Mudar a meta
          </button>
        )}
      </span>
    </div>
  )
}

function YearGoalSheet({ open, onClose, current, year }: { open: boolean; onClose: () => void; current: number | null; year: string }) {
  return (
    <Sheet open={open} onClose={onClose} title={`Meta de ${year}`} subtitle={`Batendo a meta, +${number.format(REWARD.year)} biscoitinhos`}>
      <GoalForm current={current} onClose={onClose} />
    </Sheet>
  )
}

const PRESETS = [6, 12, 24, 52]

function GoalForm({ current, onClose }: { current: number | null; onClose: () => void }) {
  const [goal, setGoal] = useState(current ? String(current) : '12')
  const n = Number(goal)
  const valid = Number.isInteger(n) && n >= 1 && n <= 365

  async function onSave() {
    const profile = await db.profiles.toCollection().first()
    if (profile) await save('profiles', { ...profile, year_goal: n })
    onClose()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-2">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={n === p}
            onClick={() => setGoal(String(p))}
            className={`press h-11 rounded-full text-[15px] tabular-nums ${n === p ? 'bg-rose font-bold text-rose-ink-strong' : 'bg-surface-2 font-medium text-ink'}`}
          >
            {p}
          </button>
        ))}
      </div>
      <Form.Group className="bg-bg">
        <Form.Row label="Livros">
          <Form.Input value={goal} onChange={(e) => setGoal(e.target.value.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" aria-invalid={!valid} className="font-semibold" />
        </Form.Row>
      </Form.Group>
      <Button disabled={!valid} onClick={onSave}>
        <Award size={20} aria-hidden />
        Salvar meta
      </Button>
    </div>
  )
}
