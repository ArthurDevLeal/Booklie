import type { Session } from '@supabase/supabase-js'
import { Share, SquarePlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Amelie } from '../components/Amelie'
import { Button } from '../components/Button'
import { Swap } from '../components/Swap'
import * as Form from '../components/Form'
import { db, save, type Profile } from '../lib/db'
import { pushSupported, REMINDER_TIMES, subscribePush } from '../lib/push'
import { loginFailed, supabase } from '../lib/supabase'
import { clip } from '../lib/text'

const NICKNAMES = ['Poquela', 'Calanguda', 'Mocinho', 'Pelacunda', 'Beicuda']

// iPadOS se apresenta como Mac; o toque denuncia
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

type Props = { session: Session | null; profile?: Profile | null }

/**
 * Onboarding (SCREENS §1): instalar (só iPhone/iPad fora do app) → entrar → nome → lembrete → primeiro livro.
 * Sem sessão mostra os dois primeiros; com sessão e onboarded = false, os outros.
 */
export default function Onboarding({ session, profile }: Props) {
  if (!session) return isIos && !installed ? <Install /> : <SignIn />
  if (!profile) return null // perfil ainda chegando do servidor
  return <Welcome profile={profile} />
}

function Page({ step, children }: { step?: number; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col gap-7 bg-linear-to-b from-rose/70 via-bg via-35% to-bg px-5 pt-[calc(env(safe-area-inset-top)+28px)] pb-[calc(env(safe-area-inset-bottom)+44px)]">
      {step && (
        <div role="img" aria-label={`Passo ${step} de 4`} className="flex justify-center gap-1.5">
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className={`h-1.5 rounded-full ${i === step ? 'w-[22px] bg-accent' : 'w-1.5 bg-accent/25'}`} />
          ))}
        </div>
      )}
      {children}
    </main>
  )
}

function Install() {
  const steps: [React.ReactNode, React.ReactNode][] = [
    [<>Toque em <strong>Compartilhar</strong></>, <Share key="i" size={22} aria-hidden className="text-accent" />],
    [<>Escolha <strong>Adicionar à Tela de Início</strong></>, <SquarePlus key="i" size={22} aria-hidden className="text-accent" />],
    [<>Abra pelo ícone da <strong>Amelie</strong></>, <img key="i" src="/amelie.png" alt="" className="size-[26px] rounded-[7px] object-cover" />],
  ]
  return (
    // sem botão de pular no iPhone: login e push só funcionam no app instalado (ARCHITECTURE §4)
    <Page step={1}>
      <div className="flex flex-col items-center gap-5 text-center">
        <img src="/amelie.png" alt="Ícone do BookLie com a Amelie" className="size-[124px] rounded-[28px] object-cover shadow-[0_20px_44px_var(--shadow-tint)]" />
        <h1 className="font-display text-[30px] leading-tight font-bold tracking-[-0.4px]">Leve o BookLie para a sua Tela de Início</h1>
        <p className="text-base leading-normal text-ink-body">Assim ele abre como um app de verdade, funciona sem internet e a Amelie pode te mandar lembretes.</p>
      </div>
      <ol className="rounded-lg bg-surface px-4 py-1.5 shadow-[0_8px_24px_var(--shadow-tint)]">
        {steps.map(([text, icon], i) => (
          <li key={i} className="flex items-center gap-3.5 py-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose text-sm font-bold text-rose-ink-strong">{i + 1}</span>
            <span className="flex-1 text-base">{text}</span>
            {icon}
          </li>
        ))}
      </ol>
      <p className="mt-auto text-center text-sm text-ink-2">O botão Compartilhar fica na barra do Safari</p>
    </Page>
  )
}

function SignIn() {
  const [failed, setFailed] = useState(loginFailed)

  async function signIn() {
    setFailed(false)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin },
    })
    if (error) setFailed(true)
  }

  return (
    <Page step={2}>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <Amelie alt="Amelie, a mascote do BookLie" className="size-42 shadow-[0_0_0_6px_var(--glass-bg),0_24px_54px_var(--shadow-tint)]" />
        <div className="flex flex-col gap-2.5">
          <h1 className="font-display text-[52px] leading-tight font-bold tracking-[-1.5px]">BookLie</h1>
          <p className="text-[17px] leading-normal text-ink-body">Sua estante, suas metas de leitura e a Amelie torcendo por você.</p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3.5">
        <button
          type="button"
          onClick={signIn}
          className="flex h-14 w-full items-center justify-center gap-3 rounded-full border border-separator bg-surface text-lg font-semibold text-ink shadow-[0_12px_30px_var(--shadow-tint)]"
        >
          {/* logo oficial do Google: as cores da marca ficam fixas */}
          <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z" />
            <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
          </svg>
          {failed ? 'Não deu certo. Tentar de novo' : 'Entrar com Google'}
        </button>
        <p className="text-[13px] text-ink-2">Seus livros ficam salvos na sua conta</p>
      </div>
    </Page>
  )
}

/** Passos com sessão: nome, lembrete e primeiro livro. Cada um salva ao continuar; onboarded só no último passo. */
const STEPS = ['name', 'reminder', 'book'] as const
type Step = (typeof STEPS)[number]

function Welcome({ profile }: { profile: Profile }) {
  const [step, setStep] = useState<Step>('name')
  return (
    <Swap index={STEPS.indexOf(step)}>
      <WelcomeStep profile={profile} step={step} setStep={setStep} />
    </Swap>
  )
}

function WelcomeStep({ profile, step, setStep }: { profile: Profile; step: Step; setStep: (step: Step) => void }) {
  const navigate = useNavigate()
  const [nickname, setNickname] = useState(profile.nickname || 'Poquela')
  const valid = nickname.trim().length > 0

  async function finish(to: string) {
    // relê: o apelido acabou de ser salvo e a cópia em `profile` pode ser a de antes
    const current = (await db.profiles.get(profile.id)) ?? profile
    await save('profiles', { ...current, onboarded: true })
    // quem leva ao destino é o App, quando já enxergar onboarded = true (senão o porteiro devolve para cá)
    navigate('/bem-vinda', { replace: true, state: { next: to } })
  }

  if (step === 'name') {
    return (
      <Page step={3}>
        <div className="mt-8 flex items-end gap-3">
          <Amelie className="size-[72px] shrink-0 shadow-[0_12px_28px_var(--shadow-tint)]" />
          <p className="rounded-[22px_22px_22px_6px] bg-surface px-4 shadow-[0_8px_24px_var(--shadow-tint)] py-3.5 font-display text-xl leading-snug font-bold">Au au! Como você quer que eu te chame?</p>
        </div>
        <div className="flex flex-col gap-2.5">
          <label htmlFor="nickname" className="text-[15px] text-ink-body">
            Seu apelido
          </label>
          <input
            id="nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={40}
            autoComplete="nickname"
            className="h-16 rounded-[20px] border border-separator bg-surface px-[18px] font-display text-[28px] font-bold caret-accent outline-none"
          />
        </div>
        <div role="group" aria-labelledby="nickname-chips" className="flex flex-col gap-2.5">
          <span id="nickname-chips" className="text-[15px] text-ink-body">
            Ou escolha um
          </span>
          <div className="flex flex-wrap gap-2">
            {NICKNAMES.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={nickname === name}
                onClick={() => setNickname(name)}
                className={`h-10 rounded-full border px-4 text-[15px] font-semibold ${nickname === name ? 'border-rose bg-rose text-rose-ink-strong' : 'border-separator bg-surface text-ink-body'}`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <Button
          className="mt-auto"
          disabled={!valid}
          onClick={async () => {
            await save('profiles', { ...profile, nickname: clip(nickname.trim(), 40) })
            // sem push (computador, Safari fora do app): pula o lembrete
            setStep(pushSupported ? 'reminder' : 'book')
          }}
        >
          Continuar
        </Button>
      </Page>
    )
  }

  if (step === 'reminder') return <ReminderStep profile={profile} onDone={() => setStep('book')} />

  return (
    <Page>
      <div className="mt-16 flex flex-col items-center gap-5 text-center">
        <Amelie className="size-28 shadow-[0_12px_28px_var(--shadow-tint)]" />
        <h1 className="font-display text-[30px] leading-tight font-bold tracking-[-0.4px]">Qual livro você está lendo agora?</h1>
        <p className="text-base text-ink-body">A Amelie guarda o seu lugar e te ajuda a chegar no fim.</p>
      </div>
      <div className="mt-auto flex flex-col">
        <Button onClick={() => finish('/adicionar')}>Buscar livro</Button>
        <Button variant="text" className="mt-2" onClick={() => finish('/')}>
          Depois
        </Button>
      </div>
    </Page>
  )
}

/** Lembrete (v1.1): horário + permissão. A permissão só pode ser pedida no toque do botão. */
function ReminderStep({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const [time, setTime] = useState(profile.reminder_time)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function enable() {
    setBusy(true)
    setError('')
    try {
      await subscribePush()
    } catch (e) {
      setBusy(false)
      // negou: segue sem lembrete (dá para ligar depois no Perfil)
      if (e instanceof Error && e.message === 'denied') return onDone()
      return setError('Não deu certo. Confira a internet e tente de novo')
    }
    const current = (await db.profiles.get(profile.id)) ?? profile
    await save('profiles', { ...current, reminder_enabled: true, reminder_time: time })
    onDone()
  }

  return (
    <Page step={4}>
      <div className="mt-8 flex items-end gap-3">
        <Amelie className="size-[72px] shrink-0 shadow-[0_12px_28px_var(--shadow-tint)]" />
        <p className="rounded-[22px_22px_22px_6px] bg-surface px-4 shadow-[0_8px_24px_var(--shadow-tint)] py-3.5 font-display text-xl leading-snug font-bold">Posso te lembrar de ler todo dia?</p>
      </div>
      <Form.Group>
        <Form.Row label="Horário">
          <Form.Select value={time} onChange={(e) => setTime(e.target.value)}>
            {REMINDER_TIMES.map((t) => (
              <option key={t} value={t}>
                {t.slice(0, 5)}
              </option>
            ))}
          </Form.Select>
        </Form.Row>
      </Form.Group>
      <p className="text-[15px] text-ink-body">Só aviso se ainda faltar leitura no dia.</p>
      <div className="mt-auto flex flex-col">
        {error && (
          <p role="alert" className="mb-3 text-center text-sm text-accent">
            {error}
          </p>
        )}
        <Button disabled={busy} onClick={enable}>
          Ativar lembretes da Amelie
        </Button>
        <Button variant="text" className="mt-2" onClick={onDone}>
          Agora não
        </Button>
      </div>
    </Page>
  )
}
