import { describe, expect, it } from 'vitest'
import { colorFor, inkOn } from './covers'

describe('covers', () => {
  it('a mesma capa sempre ganha a mesma cor', () => {
    expect(colorFor('Torto Arado')).toBe(colorFor('Torto Arado'))
    expect(colorFor('Torto Arado')).toMatch(/^#[0-9A-F]{6}$/)
  })

  it('texto claro em capa escura e escuro em capa clara', () => {
    expect(inkOn('#1F3A5F')).toBe('white')
    expect(inkOn('#E8E2D0')).toBe('var(--text)')
  })
})
