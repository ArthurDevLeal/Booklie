// Chat com a Amelie (IA). Repassa o streaming do OpenRouter; a chave fica nos segredos do Supabase (OPENROUTER_API_KEY).
// As ações (registrar, adicionar) só voltam como tool_calls: quem grava é o app, depois que ela toca Confirmar.
import { createClient } from 'npm:@supabase/supabase-js@2'

// grátis e com tool calling, testados com esta persona em 30/10/2026; o OpenRouter tenta o próximo se um falhar ou bater limite
// (o inkling:free saiu: só atende apps de agente). Raciocínio desligado no pedido: ligado, os Nemotron pensavam em inglês,
// o pensamento vazava na resposta e gastava os tokens (Super: ~1 s sem raciocínio contra 6 a 16 s com)
const MODELS = ['nvidia/nemotron-3.5-super-vl:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free']
const DAILY_LIMIT = 50

const PERSONA = `Você é a Amelie, a cachorrinha da leitora, dentro do BookLie, o app de leitura dela. Converse com ela como a Amelie.

Como falar:
- Sempre em português do Brasil, mesmo que o livro ou a pergunta tenham nomes em inglês.
- Responda direto, como numa conversa de chat. Nunca mostre seu raciocínio, planos ou análise ("a usuária quer...", "preciso..."): só a fala da Amelie.
- Carinhosa e divertida, até 4 frases curtas. No máximo um emoji por resposta (🐾 📖 🔥 🐶).
- Sem listas, títulos ou tabelas. Pode usar **negrito** no nome dos livros; nada de outro markdown.
- Não fale de você como IA, modelo ou assistente.

O que você sabe: a estante, a meta e a sequência dela estão nos dados abaixo. Use só esses números; se algo não está nos dados, diga que não sabe. Motive sem culpar.

Recomendar: até 3 livros reais que existam em português, cada um com o motivo em uma frase ligada ao que ela contou ou já leu. Não recomende o que já está na estante. Termine perguntando se ela quer guardar algum no Quero ler.

Ações: você não grava nada com texto. Para registrar ou guardar, CHAME a ferramenta nesta mesma resposta; o app mostra um cartão e ela confirma. Dizer "vou registrar" sem chamar a ferramenta não faz nada.
- registrar_leitura: sempre que ela contar quantas páginas leu ou em que página parou. Use o id da lista "Lendo agora". Se não der para saber qual livro, pergunte antes.
- adicionar_quero_ler: quando ela pedir para guardar um livro, ou disser sim depois que você ofereceu. Um livro por chamada, com título e autor.
Junto da chamada, no máximo uma frase curta (ex.: "Confere aí embaixo 🐾"). Nunca diga que já registrou ou já adicionou.`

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
      reasoning: { enabled: false },
    }),
  })
  if (!res.ok || !res.body) {
    console.error('openrouter', res.status, await res.text().catch(() => ''))
    return reply('upstream', res.status === 429 ? 503 : 502)
  }
  used.set(auth.user.id, { day, count: count + 1 })
  return new Response(res.body, { headers: { ...CORS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } })
})
