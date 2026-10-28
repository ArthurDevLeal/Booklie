import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { loginFailed, supabase } from './lib/supabase'

// Fase 0: só valida login Google dentro do app instalado no iPhone (ARCHITECTURE §7).
const installed =
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [failed, setFailed] = useState(loginFailed)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  async function signIn() {
    setFailed(false)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin },
    })
    if (error) setFailed(true)
  }

  const name = session?.user.user_metadata.full_name ?? session?.user.email

  return (
    <main className="flex min-h-dvh flex-col bg-linear-to-b from-rose/70 via-bg via-35% to-bg px-5 pt-[calc(env(safe-area-inset-top)+96px)] pb-[calc(env(safe-area-inset-bottom)+44px)]">
      <div className="flex flex-1 flex-col items-center gap-6 text-center">
        <img
          src="/amelie.png"
          alt="Amelie, a mascote do BookLie"
          className="size-42 rounded-full object-cover shadow-[0_0_0_6px_var(--glass-bg),0_24px_54px_var(--shadow-tint)]"
        />
        <div className="flex flex-col gap-2.5">
          <h1 className="font-display text-[52px] leading-tight font-bold tracking-[-1.5px]">BookLie</h1>
          <p className="text-[17px] leading-normal text-ink-body">
            {name ? `Olá, ${name}!` : 'Sua estante, suas metas de leitura e a Amelie torcendo por você.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3.5">
        {session ? (
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="h-14 w-full rounded-full bg-surface-2 text-lg font-semibold text-ink"
          >
            Sair da conta
          </button>
        ) : (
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
        )}
        <p className="text-[13px] text-ink-2">Seus livros ficam salvos na sua conta</p>
        {/* diagnóstico da Fase 0: sai quando o onboarding real entrar */}
        <p className="text-[13px] text-ink-2">
          {installed ? 'Aberto pelo app instalado' : 'Aberto no navegador'}
        </p>
      </div>
    </main>
  )
}
