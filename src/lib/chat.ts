// Chat com a Amelie (IA): o resumo que vai junto de cada mensagem, o streaming da Edge Function `chat` e o histórico.
// Os dados vão como resumo derivado (reading.ts), nunca os registros brutos.
import { findSynopsis, type BookCandidate } from './books-api'
import { spineColor } from './covers'
import { db, saveMany, type ChatMessage, type ReadingLog } from './db'
import { currentPage, dailyGoal, percent, streak, totalLeftToday, yearTotals } from './reading'
import type { ShelfItem } from './shelf'
import { supabase } from './supabase'
import { currentUserId } from './sync'
import { clip } from './text'

export type ToolCall = NonNullable<ChatMessage['tool_calls']>[number]
export type Reply = { content: string; tool_calls: ToolCall[] }
export type LogArgs = { livro_id: string; modo: 'li' | 'estou_na_pagina'; paginas: number }
export type AddArgs = { titulo: string; autor?: string }

const byAuthor = (i: ShelfItem) => `${i.book.title}${i.book.authors[0] ? ` (${i.book.authors[0]})` : ''}`

/** Texto com o que a Amelie precisa saber agora: estante, meta, sequência e o ano. */
export function chatContext(items: ShelfItem[], logs: ReadingLog[], nickname: string, today: string) {
  const of = (status: ShelfItem['reading']['status']) => items.filter((i) => i.reading.status === status)
  const reading = of('reading')
  const goals = reading.map((i) => dailyGoal(i.reading, i.book.page_count, i.logs, today))
  const s = streak(logs, today)
  const year = yearTotals(items.map((i) => i.reading), logs, Number(today.slice(0, 4)))
  const finished = of('finished').sort((a, b) => (b.reading.finished_on ?? '').localeCompare(a.reading.finished_on ?? ''))

  return [
    `Nome: ${nickname}. Hoje: ${today}.`,
    `Sequência: ${s.current} ${s.current === 1 ? 'dia' : 'dias'} (maior: ${s.longest}).`,
    goals.some(Boolean) ? `Meta de hoje: faltam ${totalLeftToday(goals)} páginas.` : 'Meta de hoje: nenhum livro com prazo.',
    `Em ${today.slice(0, 4)}: ${year.books} livros terminados, ${year.pages} páginas.`,
    'Lendo agora:',
    ...(reading.length
      ? reading.map((i, n) => {
          const page = currentPage(i.book.page_count, i.logs)
          const goal = goals[n]
          return `- [id ${i.book.id}] ${byAuthor(i)}: página ${page} de ${i.book.page_count} (${percent(page, i.book.page_count)}%)${goal ? `, faltam ${goal.left} hoje, prazo ${i.reading.target_end_on}` : ''}`
        })
      : ['- nenhum']),
    `Quero ler: ${of('want').map(byAuthor).join('; ') || 'nenhum'}.`,
    // os 40 mais recentes bastam para recomendar
    `Lidos: ${finished.slice(0, 40).map((i) => `${byAuthor(i)}${i.reading.rating ? ` nota ${i.reading.rating}` : ''}`).join('; ') || 'nenhum'}.`,
    `Abandonados: ${of('abandoned').map(byAuthor).join('; ') || 'nenhum'}.`,
  ].join('\n')
}

/** Lê o SSE do OpenRouter aos pedaços: junta o texto e as tool_calls (que chegam picadas por índice). */
export function sseReader() {
  let buffer = ''
  const reply: Reply = { content: '', tool_calls: [] }
  return {
    reply,
    push(text: string) {
      buffer += text
      const lines = buffer.split('\n')
      buffer = lines.pop()!
      for (const line of lines) {
        const data = line.trim()
        // ": OPENROUTER PROCESSING" é comentário de keep-alive
        if (!data.startsWith('data:')) continue
        const payload = data.slice(5).trim()
        if (payload === '[DONE]') continue
        const json = JSON.parse(payload)
        if (json.error) throw new Error(json.error.message ?? 'erro no meio da resposta')
        const delta = json.choices?.[0]?.delta
        if (delta?.content) reply.content += delta.content
        for (const tc of delta?.tool_calls ?? []) {
          const call = (reply.tool_calls[tc.index ?? 0] ??= { id: '', type: 'function', function: { name: '', arguments: '' } })
          if (tc.id) call.id = tc.id
          if (tc.function?.name) call.function.name += tc.function.name
          if (tc.function?.arguments) call.function.arguments += tc.function.arguments
        }
      }
    },
  }
}

export class ChatError extends Error {
  kind: 'limit' | 'failed'
  partial: string
  constructor(kind: 'limit' | 'failed', partial = '') {
    super(kind)
    this.kind = kind
    this.partial = partial
  }
}

/** Últimas mensagens para mandar, começando numa fala dela (uma resposta de ação solta no começo quebra o pedido). */
export function historyToSend(messages: ChatMessage[], max = 20) {
  const recent = messages.slice(-max)
  const start = recent.findIndex((m) => m.role === 'user')
  return recent.slice(Math.max(start, 0)).map(({ role, content, tool_calls, tool_call_id }) => ({ role, content, tool_calls, tool_call_id }))
}

/** Ações propostas que ela ainda não confirmou nem dispensou. */
export function pendingCalls(messages: ChatMessage[]) {
  const answered = new Set(messages.map((m) => m.tool_call_id).filter(Boolean))
  return messages.flatMap((m) => m.tool_calls ?? []).filter((c) => !answered.has(c.id))
}

export function argsOf<T>(call: ToolCall): Partial<T> {
  try {
    return JSON.parse(call.function.arguments || '{}')
  } catch {
    return {}
  }
}

/** Manda a conversa e chama onText a cada pedaço de texto. Falhou no meio: ChatError com o que já tinha chegado. */
export async function sendChat(messages: ChatMessage[], context: string, onText: (text: string) => void, signal: AbortSignal): Promise<Reply> {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/chat`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${data.session?.access_token ?? ''}`,
      apikey: import.meta.env.VITE_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messages: historyToSend(messages), context }),
    signal,
  }).catch((error) => {
    if (signal.aborted) throw error
    throw new ChatError('failed')
  })
  if (!res.ok || !res.body) throw new ChatError(res.status === 429 ? 'limit' : 'failed')

  const sse = sseReader()
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      sse.push(value)
      onText(sse.reply.content)
    }
  } catch (error) {
    if (signal.aborted) throw error
    throw new ChatError('failed', sse.reply.content)
  }
  // índice pulado vira buraco; e alguns modelos mandam a tool_call sem id, que o app precisa para casar a resposta
  const tool_calls = sse.reply.tool_calls.filter((c) => c?.function.name).map((c) => ({ ...c, id: c.id || crypto.randomUUID() }))
  if (!sse.reply.content.trim() && !tool_calls.length) throw new ChatError('failed')
  return { content: sse.reply.content, tool_calls }
}

/**
 * "Adicionar em Quero ler" do chat: grava livro e leitura juntos, como o Confirmar.
 * Devolve o id do livro (o que já estava na estante, se for repetido) ou null sem número de páginas (aí vai pelo Confirmar).
 */
export async function addWantBook(c: BookCandidate) {
  const same = (t: string) => t.trim().toLowerCase()
  const existing = await db.books.filter((b) => !b.deleted_at && ((!!c.isbn13 && b.isbn13 === c.isbn13) || same(b.title) === same(c.title))).first()
  if (existing) return existing.id
  if (!c.pageCount || c.pageCount > 20000) return null
  const [userId, synopsis, color] = await Promise.all([currentUserId(), findSynopsis(c), spineColor(c.coverUrl, c.title)])
  const now = new Date().toISOString()
  const bookId = crypto.randomUUID()
  await saveMany([
    ['books', {
      id: bookId, user_id: userId, source: c.source, source_id: c.sourceId, isbn13: c.isbn13 ?? null,
      title: clip(c.title.trim(), 300), authors: c.authors, publisher: c.publisher ?? null, published_year: c.year ?? null,
      synopsis: synopsis ? clip(synopsis, 10000) : null, subjects: c.subjects, page_count: c.pageCount,
      cover_url: c.coverUrl ?? null, cover_path: null, spine_path: null, spine_color: color, created_at: now, deleted_at: null,
    }],
    ['readings', {
      id: crypto.randomUUID(), user_id: userId, book_id: bookId, reading_number: 1, status: 'want',
      started_on: null, target_end_on: null, finished_on: null, rating: null, review: null, created_at: now, deleted_at: null,
    }],
  ])
  return bookId
}
