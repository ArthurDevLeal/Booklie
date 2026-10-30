import { expect, it } from 'vitest'
import { clip, tidyScan } from './text'

it('clip corta por caractere (sem quebrar emoji) e tira o caractere nulo', () => {
  expect(clip('ab😀cd', 3)).toBe('ab😀')
  expect('ab😀cd'.slice(0, 3)).not.toBe('ab😀') // o slice comum quebraria o emoji
  expect(clip(`a${String.fromCharCode(0)}b`, 10)).toBe('ab')
})

it('tidyScan junta hifenização e linhas, e mantém os parágrafos', () => {
  expect(tidyScan('Era uma vez uma me-\nnina que lia\nmuito.\n\n  Fim  \n')).toBe('Era uma vez uma menina que lia muito.\n\nFim')
  expect(tidyScan('bem-vinda\nde novo')).toBe('bem-vinda de novo')
  expect(tidyScan('olha que importa,\n\né o que\n\nvocê vê. Fim.\n\nOutro')).toBe('olha que importa, é o que você vê. Fim.\n\nOutro')
  expect(tidyScan('o es-\n\nsencial')).toBe('o essencial')
  expect(tidyScan('  \n ')).toBe('')
})
