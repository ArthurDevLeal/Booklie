// Chat com a Amelie (IA). Repassa o streaming do OpenRouter; a chave fica nos segredos do Supabase (OPENROUTER_API_KEY).
// As ações (registrar, adicionar) só voltam como tool_calls: quem grava é o app, depois que ela toca Confirmar.
import { createClient } from 'npm:@supabase/supabase-js@2'

// grátis e com tool calling, testados com esta persona em 30/10/2026; o OpenRouter tenta o próximo se um falhar ou bater limite
// (o inkling:free saiu: só atende apps de agente)
const MODELS = ['nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3.5-super-vl:free']
const DAILY_LIMIT = 50

const PERSONA = `Você é a Amelie, a cachorrinha da leitora, dentro do BookLie, o app de leitura dela. Fala em português do Brasil, carinhosa e divertida, com frases curtas (no máximo 4 frases, salvo se ela pedir mais). Pode usar um emoji de vez em quando (🐾 📖 🔥 🐶), nunca vários seguidos.
Você conhece a estante, a meta e a sequência dela pelos dados abaixo; use esses números e não invente outros. Motive sem culpar.
Recomende livros reais (de preferência com edição em português), um a três por vez, dizendo em uma frase por que combinam com o que ela já leu. Não recomende livro que já está na estante.
Ferramentas: use registrar_leitura quando ela contar quanto leu ou em que página está, e adicionar_quero_ler quando ela quiser guardar um livro. O app mostra um cartão para ela confirmar; não diga que já registrou ou adicionou. Se não souber de qual livro ela fala, pergunte.
Sem markdown além de **negrito**. Não fale de você como IA nem de modelos.`

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'registrar_leitura',
      description: 'Propõe registrar leitura num livro que ela está lendo. Ela confirma no app.',
      parameters: {
        type: 'object',
        properties: {
          livro_id: { type: 'string', description: 'id do livro, da lista "Lendo agora"' },
          modo: { type: 'string', enum: ['li', 'estou_na_pagina'], description: '"li" = leu N páginas agora; "estou_na_pagina" = parou na página N' },
          paginas: { type: 'integer', description: 'N' },
        },
        required: ['livro_id', 'modo', 'paginas'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'adicionar_quero_ler',
      description: 'Propõe adicionar um livro na lista Quero ler. Ela confirma no app.',
      parameters: {
        type: 'object',
        properties: { titulo: { type: 'string' }, autor: { type: 'string' } },
        required: ['titulo'],
      },
    },
  },
]

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const secretKeys: Record<string, string> = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')
const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKeys.default)

// shortcut: contagem em memória, zera quando a função reinicia; vira tabela se alguém abusar
const used = new Map<string, { day: string; count: number }>()

type Message = { role: 'user' | 'assistant' | 'tool'; content: string; tool_calls?: unknown[]; tool_call_id?: string }

const reply = (body: string, status: number) => new Response(body, { status, headers: CORS })

/** Corpo vindo do app: confere formato e tamanho antes de gastar a cota. */
function parse(body: unknown): { messages: Message[]; context: string } | null {
  const { messages, context } = (body ?? {}) as { messages?: unknown; context?: unknown }
  if (!Array.isArray(messages) || !messages.length || messages.length > 40) return null
  if (typeof context !== 'string' || context.length > 20000) return null
  const ok = messages.every(
    (m) =>
      m && ['user', 'assistant', 'tool'].includes(m.role) && typeof m.content === 'string' && m.content.length <= 4000 &&
      (m.tool_calls === undefined || (Array.isArray(m.tool_calls) && m.tool_calls.length <= 4)) &&
      (m.tool_call_id === undefined || typeof m.tool_call_id === 'string'),
  )
  return ok ? { messages, context } : null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return reply('method not allowed', 405)

  // verify_jwt desligado (chaves novas do Supabase): confere a sessão aqui
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  const { data: auth } = await db.auth.getUser(token)
  if (!auth.user) return reply('unauthorized', 401)

  const input = parse(await req.json().catch(() => null))
  if (!input) return reply('bad request', 400)

  const day = new Date().toISOString().slice(0, 10)
  const mine = used.get(auth.user.id)
  const count = mine?.day === day ? mine.count : 0
  if (count >= DAILY_LIMIT) return reply('limit', 429)

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('OPENROUTER_API_KEY')}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://booklieee.vercel.app',
      'X-Title': 'BookLie',
    },
    body: JSON.stringify({
      models: MODELS,
      messages: [{ role: 'system', content: `${PERSONA}\n\nDados dela agora:\n${input.context}` }, ...input.messages],
      tools: TOOLS,
      stream: true,
      max_tokens: 800,
    }),
  })
  if (!res.ok || !res.body) {
    console.error('openrouter', res.status, await res.text().catch(() => ''))
    return reply('upstream', res.status === 429 ? 503 : 502)
  }
  used.set(auth.user.id, { day, count: count + 1 })
  return new Response(res.body, { headers: { ...CORS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } })
})
