import { createClient, type Session } from '@supabase/supabase-js'

// lido antes do createClient, que às vezes limpa o ?error= sozinho; limpamos sempre
// para o aviso não voltar a cada abertura do app
export const loginFailed = /[?&#]error=/.test(location.search + location.hash)
if (loginFailed) history.replaceState(null, '', location.pathname)

// nomes criados pela integração Supabase da Vercel (ela mantém os valores em dia)
export const supabase = createClient(
  import.meta.env.VITE_PUBLIC_SUPABASE_URL,
  import.meta.env.VITE_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
)

/**
 * Sessão salva no aparelho, lida na hora. O getSession renova o token vencido pela rede antes de responder:
 * com internet ruim ele demora (tela vazia) e sem internet devolve null (tela de entrar). Com isto o app abre
 * já logado e o supabase renova sozinho quando a conexão voltar.
 */
export function storedSession(): Session | null {
  try {
    const key = `sb-${new URL(import.meta.env.VITE_PUBLIC_SUPABASE_URL).hostname.split('.')[0]}-auth-token` // padrão do supabase-js
    const session = JSON.parse(localStorage.getItem(key) ?? 'null')
    return session?.user?.id ? session : null
  } catch {
    return null
  }
}
