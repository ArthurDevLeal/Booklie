import { useLiveQuery } from 'dexie-react-hooks'
import { Bird, Check, ChevronDown, ChevronLeft, CloudRain, Flame, Minus, Music, Pause, Play, Plus, Square, VolumeX, Waves, Wind, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState, type ButtonHTMLAttributes } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { Sheet } from '../components/Sheet'
import { colorFor } from '../lib/covers'
import { db } from '../lib/db'
import { coverOf } from '../lib/photos'
import { SOUNDS, chime, playSound, unlockAudio, type SoundKind } from '../lib/sounds'
import { PRESETS, clampMinutes, clock, isSpotifyLink } from '../lib/timer'
import { useBack } from '../lib/useBack'
import { usePanel } from '../lib/usePanel'

const ICON: Record<SoundKind, LucideIcon> = { rain: CloudRain, waves: Waves, fire: Flame, birds: Bird, brown: Wind, music: Music, none: VolumeX }
const SPOTIFY_SEARCH = 'https://open.spotify.com/search/lofi%20para%20ler'

// preferências deste aparelho (duração, som, playlist): conveniência, não dado da conta
function stored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}
function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // sem armazenamento (aba privada): só não lembra na próxima vez
  }
}

type Phase = { kind: 'setup' } | { kind: 'running'; endAt: number } | { kind: 'paused'; left: number } | { kind: 'done' }

/**
 * Hora da leitura (`/leitura/:bookId?`, SCREENS §11): timer com círculos que respiram sobre a capa do livro,
 * sons gerados no aparelho e atalho para o Spotify. Só local: não grava nada na conta.
 */
export default function ReadingTimer() {
  const { bookId } = useParams()
  const back = useBack()
  const navigate = useNavigate()
  const panel = usePanel()
  const book = useLiveQuery(async () => (bookId ? ((await db.books.get(bookId)) ?? null) : null), [bookId])

  const [minutes, setMinutes] = useState(() => clampMinutes(stored('leitura:minutos', 20)))
  const [sound, setSound] = useState<SoundKind>(() => stored('leitura:som', 'rain'))
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' })
  const [now, setNow] = useState(Date.now)

  // relógio pelo horário de fim, não por contagem: segue certo com a tela bloqueada ou o app em segundo plano
  useEffect(() => {
    if (phase.kind !== 'running') return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= phase.endAt) {
        setPhase({ kind: 'done' })
        chime()
      }
    }
    const timer = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [phase])

  // o som só toca com o timer correndo; trocar de som no meio troca na hora
  useEffect(() => (phase.kind === 'running' ? playSound(sound) : undefined), [phase.kind, sound])

  const left = phase.kind === 'running' ? phase.endAt - now : phase.kind === 'paused' ? phase.left : phase.kind === 'done' ? 0 : minutes * 60_000
  const live = book && !book.deleted_at ? book : null

  function run(ms: number) {
    unlockAudio() // dentro do toque: o iPhone só libera o áudio assim
    const t = Date.now()
    setNow(t)
    setPhase({ kind: 'running', endAt: t + ms })
  }
  function setDuration(m: number) {
    const value = clampMinutes(m)
    setMinutes(value)
    store('leitura:minutos', value)
  }

  const caption =
    phase.kind === 'paused' ? 'Pausado' : phase.kind === 'done' ? 'Tempo concluído' : live ? live.title : phase.kind === 'setup' ? 'Quanto tempo hoje?' : 'Boa leitura'

  // clip e não hidden: a tela inteira é fixa, nada pode rolar ela (nem o foco num botão)
  return (
    <main className="relative flex h-dvh flex-col overflow-clip text-on-dark">
      {/* fundo: a capa do livro ampliada e desfocada, como o topo do Hoje; sem livro, o vinho do app */}
      <div aria-hidden className="absolute inset-0 overflow-hidden bg-rose-ink-strong" style={live ? { background: live.spine_color ?? colorFor(live.title) } : undefined}>
        {live && coverOf(live) && <img src={coverOf(live)} alt="" decoding="async" className="absolute inset-0 size-full scale-125 object-cover blur-[48px] saturate-115" />}
        <div className="absolute inset-0 bg-linear-to-b from-ink/45 via-ink/30 to-ink/60" />
        {/* pausado: a sala escurece um pouco, como luz apagando */}
        <div className={`absolute inset-0 bg-ink/30 transition-opacity duration-700 ${phase.kind === 'paused' ? 'opacity-100' : 'opacity-0'}`} />
      </div>

      <header className="relative flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
        <Round aria-label="Voltar" onClick={back}>
          <ChevronLeft size={22} aria-hidden />
        </Round>
        <button
          type="button"
          aria-label={`Som: ${SOUNDS.find((s) => s.value === sound)?.label}. Trocar`}
          onClick={() => panel.open('som')}
          className="press flex h-11 items-center gap-2 rounded-full bg-surface pr-3.5 pl-4 text-[15px] font-semibold text-ink shadow-[0_6px_16px_var(--shadow-dark)]"
        >
          <SoundIcon kind={sound} />
          {SOUNDS.find((s) => s.value === sound)?.label}
          <ChevronDown size={18} aria-hidden className="opacity-80" />
        </button>
        <span className="size-11" />
      </header>

      <section aria-label="Timer" className="relative flex flex-1 items-center justify-center">
        <Rings mode={phase.kind === 'running' ? 'breathe' : phase.kind === 'setup' ? 'calm' : 'still'} />
        <div className="relative flex flex-col items-center gap-2 px-10 text-center [text-shadow:0_2px_12px_var(--shadow-dark)]">
          <p role="timer" aria-live="off" className="font-display text-[68px] leading-none font-bold tracking-[-1px] tabular-nums">
            {clock(left)}
          </p>
          <p aria-live="polite" className="line-clamp-2 max-w-[240px] text-[15px] font-semibold text-on-dark/85">
            {caption}
          </p>
        </div>
      </section>

      <div className="relative flex flex-col items-center gap-6 px-5 pb-[calc(env(safe-area-inset-bottom)+28px)]">
        {phase.kind === 'setup' && (
          <div role="radiogroup" aria-label="Duração em minutos" className="flex justify-center gap-2.5">
            {PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={m === minutes}
                aria-label={`${m} minutos`}
                onClick={() => setDuration(m)}
                className={`press size-11 rounded-full text-[15px] font-bold tabular-nums shadow-[0_6px_16px_var(--shadow-dark)] ${m === minutes ? 'bg-rose text-rose-ink-strong' : 'bg-surface text-ink'}`}
              >
                {m}
              </button>
            ))}
          </div>
        )}

        {phase.kind === 'done' ? (
          <div className="flex w-full flex-col gap-2">
            {live && <Button onClick={() => navigate(`/livro/${live.id}?painel=registrar`, { replace: true })}>Registrar leitura</Button>}
            <button type="button" onClick={() => setPhase({ kind: 'setup' })} className="h-12 text-[15px] font-semibold text-on-dark">
              Ler mais um pouco
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-7">
            {phase.kind === 'setup' ? (
              <Round aria-label="Menos 5 minutos" onClick={() => setDuration(minutes - 5)} disabled={minutes <= 5}>
                <Minus size={22} aria-hidden />
              </Round>
            ) : (
              <Round aria-label="Encerrar" onClick={() => setPhase({ kind: 'setup' })}>
                <Square size={18} aria-hidden className="fill-current" />
              </Round>
            )}

            <button
              type="button"
              aria-label={phase.kind === 'running' ? 'Pausar' : phase.kind === 'paused' ? 'Continuar' : 'Começar'}
              onClick={() =>
                phase.kind === 'running'
                  ? setPhase({ kind: 'paused', left: Math.max(phase.endAt - Date.now(), 0) })
                  : run(phase.kind === 'paused' ? phase.left : minutes * 60_000)
              }
              className="press flex size-[76px] items-center justify-center rounded-full bg-rose text-rose-ink-strong shadow-[inset_0_1px_0_var(--glass-shine),0_14px_32px_var(--shadow-dark)]"
            >
              {phase.kind === 'running' ? <Pause size={30} aria-hidden className="fill-current" /> : <Play size={30} aria-hidden className="ml-1 fill-current" />}
            </button>

            {phase.kind === 'setup' ? (
              <Round aria-label="Mais 5 minutos" onClick={() => setDuration(minutes + 5)} disabled={minutes >= 180}>
                <Plus size={22} aria-hidden />
              </Round>
            ) : (
              <span className="size-11" />
            )}
          </div>
        )}
      </div>

      <SoundSheet open={panel.panel === 'som'} onClose={panel.close} sound={sound} onPick={(s) => {
        setSound(s)
        store('leitura:som', s)
        panel.close()
      }} />
    </main>
  )
}

/** Botão redondo liso (sem vidro): claro sobre o fundo escuro da sala. */
function Round({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label': string }) {
  return (
    <button
      type="button"
      className={`press flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-[0_6px_16px_var(--shadow-dark)] disabled:opacity-40 ${className}`}
      {...props}
    />
  )
}

function SoundIcon({ kind, size = 18 }: { kind: SoundKind; size?: number }) {
  const Icon = ICON[kind]
  return <Icon size={size} aria-hidden />
}

// tamanhos dos círculos, do de fora para o de dentro
const RINGS = [320, 250, 186, 128]

// luz rosa vindo de cima em cada círculo: o de dentro mais aceso, o de fora quase some
const ringFill = (i: number) =>
  `radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--rose) ${22 + i * 14}%, transparent), color-mix(in srgb, var(--rose-ink) ${6 + i * 6}%, transparent) 72%)`

type RingMode = 'breathe' | 'calm' | 'still'

/**
 * Círculos em degradê que pulsam do de dentro para fora, como uma onda. Correndo: respiração de 8 s (4 enchendo, 4 esvaziando).
 * Antes de começar: pulso leve. Pausado ou no fim: parados.
 */
function Rings({ mode }: { mode: RingMode }) {
  return (
    <div aria-hidden className="absolute inset-0 flex items-center justify-center">
      {/* brilho difuso por trás, que acende junto com a respiração */}
      <motion.span
        className="absolute size-[380px] rounded-full"
        style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--rose) 40%, transparent), transparent 68%)' }}
        animate={mode === 'still' ? { opacity: 0.5, scale: 1 } : { opacity: [0.45, 0.9, 0.45], scale: [0.96, 1.06, 0.96] }}
        transition={mode === 'still' ? { duration: 0.8 } : { duration: mode === 'breathe' ? 8 : 5, repeat: Infinity, ease: 'easeInOut' }}
      />
      {RINGS.map((size, i) => (
        <motion.span
          key={size}
          className="absolute rounded-full"
          style={{ width: size, height: size, background: ringFill(i) }}
          animate={mode === 'still' ? { scale: 1 } : { scale: [1, mode === 'breathe' ? 1.1 : 1.035, 1] }}
          transition={
            mode === 'still'
              ? { duration: 0.8 }
              : { duration: mode === 'breathe' ? 8 : 5, repeat: Infinity, ease: 'easeInOut', delay: (RINGS.length - 1 - i) * 0.35 }
          }
        />
      ))}
    </div>
  )
}

type SheetProps = { open: boolean; onClose: () => void; sound: SoundKind; onPick: (sound: SoundKind) => void }

/** Painel `som`: os sons do app e o atalho para a playlist no Spotify. */
function SoundSheet({ open, onClose, sound, onPick }: SheetProps) {
  const [link, setLink] = useState(() => stored('leitura:spotify', ''))
  const bad = link.trim() !== '' && !isSpotifyLink(link)

  function openSpotify() {
    store('leitura:spotify', bad ? '' : link.trim())
    unlockAudio(true) // daqui em diante o som do BookLie toca junto, sem pausar o Spotify
    window.open(isSpotifyLink(link) ? link.trim() : SPOTIFY_SEARCH, '_blank', 'noopener')
  }

  return (
    <Sheet open={open} onClose={onClose} title="Som da leitura">
      <div role="radiogroup" aria-label="Som" className="flex flex-col">
        {SOUNDS.map((s) => (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={s.value === sound}
            onClick={() => onPick(s.value)}
            className="flex h-14 items-center gap-3.5 text-left text-[17px]"
          >
            <span className={s.value === sound ? 'text-accent' : 'text-ink-2'}>
              <SoundIcon kind={s.value} size={22} />
            </span>
            <span className={`flex-1 ${s.value === sound ? 'font-semibold' : ''}`}>{s.label}</span>
            {s.value === sound && <Check size={20} aria-hidden className="text-accent" />}
          </button>
        ))}
      </div>

      <section className="mt-5 flex flex-col gap-3 border-t border-separator pt-5">
        <h3 className="font-display text-[17px] font-bold">Spotify</h3>
        <p className="text-[15px] text-ink-body">A sua playlist toca no app do Spotify, e o timer e o som daqui continuam junto.</p>
        <Form.Group className="bg-bg">
          <Form.Row label="Playlist">
            <Form.Input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" placeholder="Cole o link da playlist" aria-invalid={bad} />
          </Form.Row>
        </Form.Group>
        {bad && <p className="text-sm font-semibold text-amber-ink">Esse link não é do Spotify. Copie em Compartilhar › Copiar link.</p>}
        <Button variant="secondary" onClick={openSpotify}>
          <Music size={20} aria-hidden />
          {isSpotifyLink(link) ? 'Abrir a playlist' : 'Abrir o Spotify'}
        </Button>
      </section>
    </Sheet>
  )
}
