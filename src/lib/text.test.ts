import { expect, it } from 'vitest'
import { clip } from './text'

it('clip corta por caractere (sem quebrar emoji) e tira o caractere nulo', () => {
  expect(clip('ab😀cd', 3)).toBe('ab😀')
  expect('ab😀cd'.slice(0, 3)).not.toBe('ab😀') // o slice comum quebraria o emoji
  expect(clip(`a${String.fromCharCode(0)}b`, 10)).toBe('ab')
})
