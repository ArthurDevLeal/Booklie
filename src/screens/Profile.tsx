import { useLiveQuery } from 'dexie-react-hooks'
import { Award, ChevronRight, Cloud, CloudOff, Flame, FolderHeart, LogOut, Quote, RefreshCw, Route, Smartphone, Sparkles, Store, Wand2, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Amelie } from '../components/Amelie'
import * as Form from '../components/Form'
import { Segmented } from '../components/Segmented'
import { db, save, type Profile as ProfileRow } from '../lib/db'
import { PREF, usePref } from '../lib/prefs'
import { DEFAULT_THEME, setTheme, type Theme } from '../lib/theme'
import { pushSupported, REMINDER_TIMES, subscribePush } from '../lib/push'
import { streak } from '../lib/reading'
import type { ShopMe } from '../lib/shop'
import { SOUNDS, type SoundKind } from '../lib/sounds'
import { signOut, sync } from '../lib/sync'
import { clip } from '../lib/text'
import { PRESETS as TIMER_MINUTES } from '../lib/timer'
import { useToday } from '../lib/useToday'

// fusos do aparelho (Safari 15.4+); sem a API, pelo menos o padrão
const ZONES: string[] = Intl.supportedValuesOf?.('timeZone') ?? ['America/Sao_Paulo']
const zoneLabel = (zone: string) => zone.split('/').at(-1)!.replaceAll('_', ' ')
const GOALS = [3, 6, 10, 12, 15, 20, 24, 30, 40, 52, 75, 100]
const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** Perfil e ajustes (SCREENS §9): quem ela é, como o app se comporta, atalhos, dados e conta. */
export default function Profile() {
  const profile = useLiveQuery(() => db.profiles.toCollection().first(), [])
  return (
    <main className="relative flex flex-col gap-[22px] px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+110px)]">
      <div aria-hidden className="absolute -top-44 left-1/2 h-[500px] w-[540px] -translate-x-1/2 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--rose)_75%,transparent),transparent)]" />
      <div className="relative flex flex-col items-center gap-2.5 pt-1.5">
        <Amelie className="size-[104px] shadow-[0_0_0_4px_var(--surface),0_16px_36px_var(--shadow-tint)]" />
        <h1 className="font-display text-[30px] font-bold">{profile?.nickname ?? 'Poquela'}</h1>
        <p className="-mt-1.5 text-sm text-ink-2">Conectada com Google</p>
      </div>
      <Summary />

      {/* key: remonta o formulário quando o perfil chega do servidor, com os valores dele */}
      {profile && <Settings key={profile.id} profile={profile} />}

      <p className="text-center font-display text-sm text-ink-2">Feito com 💗 para a Poquela · v1.2</p>
    </main>
  )
}

/** Três números de quem ela é como leitora: lidos, sequência e o que está na estante. */
function Summary() {
  const today = useToday()
  const data = useLiveQuery(async () => {
    const [books, readings, logs] = await Promise.all([db.books.toArray(), db.readings.toArray(), db.reading_logs.toArray()])
    const alive = new Set(books.filter((b) => !b.deleted_at).map((b) => b.id))
    const live = readings.filter((r) => !r.deleted_at && alive.has(r.book_id))
    return { finished: live.filter((r) => r.status === 'finished').length, shelf: alive.size, streak: streak(logs, today).current }
  }, [today])
  if (!data) return null
  const tiles: [ReactNode, string][] = [
    [data.finished, data.finished === 1 ? 'livro lido' : 'livros lidos'],
    [
      <span key="s" className="flex items-center gap-1">
        <Flame size={20} aria-hidden className="fill-amber text-amber-ink" />
        {data.streak}
      </span>,
      data.streak === 1 ? 'dia seguido' : 'dias seguidos',
    ],
    [data.shelf, 'na estante'],
  ]
  return (
    <dl className="relative grid grid-cols-3 divide-x divide-separator rounded-[20px] bg-surface py-3.5 shadow-[0_8px_24px_var(--shadow-tint)]">
      {tiles.map(([value, label]) => (
        <div key={label} className="flex flex-col-reverse items-center gap-0.5">
          <dt className="text-[13px] text-ink-2">{label}</dt>
          <dd className="font-display text-[30px] leading-none font-extrabold tracking-[-1px] tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="relative flex flex-col gap-1.5">
      <h2 className="px-4 text-[13px] font-semibold text-ink-2">{title}</h2>
      {children}
      {note && <p className="px-4 text-[13px] leading-snug text-ink-2">{note}</p>}
    </section>
  )
}

function Settings({ profile }: { profile: ProfileRow }) {
  const [nickname, setNickname] = useState(profile.nickname)
  const zones = ZONES.includes(profile.timezone) ? ZONES : [profile.timezone, ...ZONES]
  const goal = profile.year_goal ?? null
  const goals = goal && !GOALS.includes(goal) ? [...GOALS, goal].sort((a, b) => a - b) : GOALS

  return (
    <>
      <Section title="Você">
        <Form.Group>
          <Form.Row label="Como a Amelie te chama">
            <Form.Input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              // salva ao sair do campo; vazio volta para o apelido de antes
              onBlur={() => {
                const value = clip(nickname.trim(), 40)
                if (!value) return setNickname(profile.nickname)
                if (value !== profile.nickname) void save('profiles', { ...profile, nickname: value })
              }}
              maxLength={40}
              className="text-right text-ink-2"
            />
          </Form.Row>
          <Form.Row label={`Meta de ${new Date().getFullYear()}`}>
            <Form.Select value={goal ?? ''} onChange={(e) => void save('profiles', { ...profile, year_goal: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Sem meta</option>
              {goals.map((g) => (
                <option key={g} value={g}>
                  {g} livros
                </option>
              ))}
            </Form.Select>
          </Form.Row>
        </Form.Group>
      </Section>

      <ReadingPrefs />
      {pushSupported && <Reminder profile={profile} />}
      <Appearance />
      <MotionPrefs />
      <Shortcuts />
      <DataSection />

      <Section title="Conta">
        <Form.Group>
          <Form.Row label="Fuso horário">
            <Form.Select value={profile.timezone} onChange={(e) => void save('profiles', { ...profile, timezone: e.target.value })}>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zoneLabel(zone)}
                </option>
              ))}
            </Form.Select>
          </Form.Row>
          <button type="button" onClick={signOut} className="flex h-[50px] w-full items-center gap-2.5 text-base font-semibold text-accent">
            <LogOut size={20} aria-hidden />
            Sair da conta
          </button>
        </Form.Group>
      </Section>
    </>
  )
}

/** Padrões deste aparelho para registrar e para a Hora da leitura (as telas continuam deixando trocar na hora). */
function ReadingPrefs() {
  const [mode, setMode] = usePref<'at' | 'read'>(PREF.logMode, 'at')
  const [minutes, setMinutes] = usePref<number>(PREF.timerMinutes, 20)
  const [sound, setSound] = usePref<SoundKind>(PREF.timerSound, 'rain')
  return (
    <Section title="Leitura">
      <Form.Group>
        <Form.Row label="Registrar por">
          <Form.Select value={mode} onChange={(e) => setMode(e.target.value as 'at' | 'read')}>
            <option value="at">Página em que estou</option>
            <option value="read">Páginas que li</option>
          </Form.Select>
        </Form.Row>
        <Form.Row label="Hora da leitura">
          <Form.Select value={TIMER_MINUTES.includes(minutes) ? minutes : ''} onChange={(e) => setMinutes(Number(e.target.value))}>
            {!TIMER_MINUTES.includes(minutes) && <option value="">{minutes} min</option>}
            {TIMER_MINUTES.map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </Form.Select>
        </Form.Row>
        <Form.Row label="Som">
          <Form.Select value={sound} onChange={(e) => setSound(e.target.value as SoundKind)}>
            {SOUNDS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Form.Select>
        </Form.Row>
      </Form.Group>
    </Section>
  )
}

/** Lembrete diário (v1.1): ligar pede a permissão e assina este aparelho; desligar só avisa o servidor para não mandar. */
function Reminder({ profile }: { profile: ProfileRow }) {
  const [error, setError] = useState('')
  const denied = error === 'denied' || Notification.permission === 'denied'

  async function toggle(on: boolean) {
    setError('')
    if (on) {
      try {
        await subscribePush()
      } catch (e) {
        return setError(e instanceof Error && e.message === 'denied' ? 'denied' : 'Não deu certo. Confira a internet e tente de novo')
      }
    }
    await save('profiles', { ...profile, reminder_enabled: on })
  }

  return (
    <Section
      title="Lembrete"
      note={
        error || denied ? (
          <span role="alert">{denied ? 'Ative as notificações em Ajustes > Notificações > BookLie' : error}</span>
        ) : profile.reminder_enabled ? (
          'A Amelie avisa quantas páginas faltam para a meta do dia.'
        ) : null
      }
    >
      <Form.Group>
        <Form.Row label="Lembrete diário">
          <Form.Switch checked={profile.reminder_enabled} onChange={toggle} />
        </Form.Row>
        {profile.reminder_enabled && (
          <>
            <Form.Row label="Horário">
              <Form.Select value={profile.reminder_time} onChange={(e) => void save('profiles', { ...profile, reminder_time: e.target.value })}>
                {REMINDER_TIMES.map((time) => (
                  <option key={time} value={time}>
                    {time.slice(0, 5)}
                  </option>
                ))}
              </Form.Select>
            </Form.Row>
            <Form.Row label="Só se ainda não li">
              <Form.Switch checked={!!profile.reminder_only_unread} onChange={(on) => void save('profiles', { ...profile, reminder_only_unread: on })} />
            </Form.Row>
          </>
        )}
      </Form.Group>
    </Section>
  )
}

const THEMES: { value: Theme; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]

/** Claro, escuro ou seguindo o iPhone (só neste aparelho). */
function Appearance() {
  const [theme] = usePref<Theme>(PREF.theme, DEFAULT_THEME)
  return (
    <Section title="Aparência" note={theme === 'auto' ? 'Segue o modo claro ou escuro do iPhone.' : undefined}>
      <Segmented label="Aparência" options={THEMES} value={theme} onChange={setTheme} />
    </Section>
  )
}

function MotionPrefs() {
  const [motion, setMotion] = usePref<'user' | 'always'>(PREF.motion, 'user')
  const [confetti, setConfetti] = usePref<boolean>(PREF.confetti, true)
  const [chime, setChime] = usePref<boolean>(PREF.chime, true)
  return (
    <Section title="Movimento e som" note="Valem só para este aparelho.">
      <Form.Group>
        <Form.Row label="Menos animação">
          <Form.Switch checked={motion === 'always'} onChange={(on) => setMotion(on ? 'always' : 'user')} />
        </Form.Row>
        <Form.Row label="Confete nas comemorações">
          <Form.Switch checked={confetti} onChange={setConfetti} />
        </Form.Row>
        <Form.Row label="Sininho no fim do timer">
          <Form.Switch checked={chime} onChange={setChime} />
        </Form.Row>
      </Form.Group>
    </Section>
  )
}

function LinkRow({ to, icon: Icon, label, detail }: { to: string; icon: LucideIcon; label: string; detail?: string }) {
  return (
    <Link to={to} className="flex h-[50px] items-center gap-3 text-base">
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-rose text-rose-ink-strong">
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {detail && <span className="truncate text-[15px] text-ink-2">{detail}</span>}
      <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-2" />
    </Link>
  )
}

function Shortcuts() {
  const year = useToday().slice(0, 4)
  const shop = useLiveQuery(() => db.meta.get('shop'), [])
  const me = shop ? (JSON.parse(shop.value) as ShopMe) : undefined
  return (
    <Section title="Atalhos">
      <Form.Group>
        <LinkRow to="/conquistas" icon={Award} label="Conquistas" />
        <LinkRow to="/colecoes" icon={FolderHeart} label="Coleções" />
        <LinkRow to="/citacoes" icon={Quote} label="Citações" />
        <LinkRow to="/jornada" icon={Route} label="Minha jornada" />
        <LinkRow to={`/retrospectiva/${year}`} icon={Sparkles} label="Retrospectiva" detail={year} />
        {(me?.shop || me?.is_manager) && <LinkRow to="/loja" icon={Store} label="Lojinha da Amelie" />}
        {me?.shop?.role === 'manager' && <LinkRow to="/extras" icon={Wand2} label="Extras" detail="Só você vê" />}
      </Form.Group>
    </Section>
  )
}

/** O que ainda não subiu para a nuvem (outbox + fotos) e o botão de sincronizar. Instalar só aparece fora do app instalado. */
function DataSection() {
  const waiting = useLiveQuery(async () => (await db.outbox.count()) + (await db.pending_uploads.count()), [])
  const [online, setOnline] = useState(navigator.onLine)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    addEventListener('online', update)
    addEventListener('offline', update)
    return () => {
      removeEventListener('online', update)
      removeEventListener('offline', update)
    }
  }, [])

  const status = !online ? 'Sem internet' : waiting ? `${waiting} ${waiting === 1 ? 'mudança na fila' : 'mudanças na fila'}` : 'Tudo salvo'
  const StatusIcon = online ? Cloud : CloudOff

  async function run() {
    setBusy(true)
    await sync().finally(() => setBusy(false))
  }

  return (
    <Section title="Dados" note={!installed ? 'No Safari: Compartilhar e depois Adicionar à Tela de Início. Instalado, o BookLie avisa e funciona sem internet.' : undefined}>
      <Form.Group>
        <div className="flex h-[50px] items-center gap-3 text-base">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-surface-2 text-ink-2">
            <StatusIcon size={18} />
          </span>
          <span className={`min-w-0 flex-1 truncate ${waiting && online ? 'font-semibold text-amber-ink' : ''}`}>{status}</span>
          <button type="button" onClick={run} disabled={busy || !online} className="flex items-center gap-1.5 text-[15px] font-semibold text-accent disabled:opacity-50">
            <RefreshCw size={16} aria-hidden className={busy ? 'animate-spin motion-reduce:animate-none' : ''} />
            Sincronizar
          </button>
        </div>
        {!installed && (
          <div className="flex h-[50px] items-center gap-3 text-base">
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-rose text-rose-ink-strong">
              <Smartphone size={18} />
            </span>
            <span className="min-w-0 flex-1 truncate">Instalar na Tela de Início</span>
          </div>
        )}
      </Form.Group>
    </Section>
  )
}
