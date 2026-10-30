import { expect, test, vi } from 'vitest'
import type { ChatMessage } from './db'

vi.mock('./supabase', () => ({ supabase: {} }))
const { historyToSend, pendingCalls, sseReader } = await import('./chat')

const chunk = (delta: object) => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`

test('junta o texto mesmo com a linha cortada no meio', () => {
  const sse = sseReader()
  const text = ': OPENROUTER PROCESSING\n\n' + chunk({ content: 'Oi, ' }) + chunk({ content: 'Poquela!' }) + 'data: [DONE]\n\n'
  sse.push(text.slice(0, 40))
  sse.push(text.slice(40))
  expect(sse.reply.content).toBe('Oi, Poquela!')
})

test('monta a tool_call que chega picada', () => {
  const sse = sseReader()
  sse.push(chunk({ tool_calls: [{ index: 0, id: 'c1', function: { name: 'registrar_leitura', arguments: '{"livro_id":"b1",' } }] }))
  sse.push(chunk({ tool_calls: [{ index: 0, function: { arguments: '"modo":"li","paginas":30}' } }] }))
  expect(sse.reply.tool_calls).toEqual([
    { id: 'c1', type: 'function', function: { name: 'registrar_leitura', arguments: '{"livro_id":"b1","modo":"li","paginas":30}' } },
  ])
})

test('erro no meio da resposta vira exceção', () => {
  const sse = sseReader()
  expect(() => sse.push(`data: ${JSON.stringify({ error: { message: 'caiu' } })}\n`)).toThrow('caiu')
})

const msg = (role: ChatMessage['role'], extra: Partial<ChatMessage> = {}): ChatMessage => ({ id: '', role, content: '', created_at: '', ...extra })

test('histórico começa numa fala dela e ação sem resposta fica pendente', () => {
  const call = { id: 'c1', type: 'function' as const, function: { name: 'adicionar_quero_ler', arguments: '{}' } }
  const all = [msg('assistant', { tool_calls: [call] }), msg('tool', { tool_call_id: 'c1' }), msg('user', { content: 'oi' }), msg('assistant', { tool_calls: [{ ...call, id: 'c2' }] })]
  expect(historyToSend(all, 3).map((m) => m.role)).toEqual(['user', 'assistant'])
  expect(pendingCalls(all).map((c) => c.id)).toEqual(['c2'])
})
