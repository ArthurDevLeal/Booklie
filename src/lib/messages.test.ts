import { beforeEach, expect, test, vi } from 'vitest'
import { noticeText, pickMessage } from './messages'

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

test('não sorteia mensagem que pede um dado que não veio', () => {
  // a 3ª do dia pede {falta}: sem prazo fica de fora (cai na 4ª); com prazo volta (a 4ª, última mostrada, sai)
  expect(pickMessage('day', { nome: 'Poquela' }, seq(0.5, 0.5))).toBe('A Amelie escolheu o sofá. Você escolhe o livro.')
  expect(pickMessage('day', { nome: 'Poquela', falta: 12 }, seq(0.5, 0.5))).toBe('Poquela, hoje tem 12 páginas te esperando 📖')
})

test('aviso da lojinha: quantidade só quando passa de 1', () => {
  expect(noticeText('redeemed', { name: 'Poquela', item: 'Caneca', quantity: 2, total: 600 })).toBe('Poquela resgatou Caneca ×2 por 600 biscoitinhos. Hora de providenciar!')
  expect(noticeText('delivered', { item: 'Caneca', quantity: 1, total: 300 })).toBe('Caneca entregue! A Amelie conferiu o pacote 🐾')
})
