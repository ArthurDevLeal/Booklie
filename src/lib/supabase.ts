import { createClient } from '@supabase/supabase-js'

// lido antes do createClient, que às vezes limpa o ?error= sozinho; limpamos sempre
// para o aviso não voltar a cada abertura do app
export const loginFailed = /[?&#]error=/.test(location.search + location.hash)
if (loginFailed) history.replaceState(null, '', location.pathname)

// nomes criados pela integração Supabase da Vercel (ela mantém os valores em dia)
export const supabase = createClient(
  import.meta.env.VITE_PUBLIC_SUPABASE_URL,
  import.meta.env.VITE_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
)
