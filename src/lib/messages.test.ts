import { beforeEach, expect, test, vi } from 'vitest'
import { pickMessage } from './messages'

const seq = (...values: number[]) => () => values.shift() ?? 0.99

// os testes rodam no Node: um localStorage de mentira basta
beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
})

test('troca {nome} e nunca repete a última', () => {
  expect(pickMessage('goal', { nome: 'Poquela' }, seq(0, 0.5))).toBe('META BATIDA, Poquela! A Amelie tá correndo em círculos pela casa 🎉')
  // o mesmo sorteio de novo pula a primeira
  expect(pickMessage('goal', { nome: 'Poquela' }, seq(0, 0.5))).toMatch(/^Aí sim, Poquela!/)
})

test('de vez em quando usa um apelido', () => {
  expect(pickMessage('goal', { nome: 'Poquela' }, seq(0, 0.1, 0))).toMatch(/^META BATIDA, Calanguda!/)
})
