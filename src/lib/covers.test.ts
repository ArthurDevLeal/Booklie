import { describe, expect, it } from 'vitest'
import { colorFor, inkOn, mixHex, photoSpineSize, spineSize } from './covers'

describe('covers', () => {
  it('a mesma capa sempre ganha a mesma cor', () => {
    expect(colorFor('Torto Arado')).toBe(colorFor('Torto Arado'))
    expect(colorFor('Torto Arado')).toMatch(/^#[0-9A-F]{6}$/)
  })

  it('lombada: 28 a 56 px pelas páginas, 150 a 180 px fixa pelo id', () => {
    expect(spineSize(0, 'a').width).toBe(28)
    expect(spineSize(450, 'a').width).toBe(42)
    expect(spineSize(5000, 'a').width).toBe(56)
    const { height } = spineSize(100, 'b07f')
    expect(height).toBeGreaterThanOrEqual(150)
    expect(height).toBeLessThanOrEqual(180)
    expect(spineSize(100, 'b07f').height).toBe(height)
  })

  it('lombada com foto: 180 px de altura e a largura da proporção da foto, entre 18 e 56 px', () => {
    expect(photoSpineSize(0.2)).toEqual({ width: 36, height: 180 })
    expect(photoSpineSize(0.05).width).toBe(18)
    expect(photoSpineSize(1).width).toBe(56)
    expect(photoSpineSize()).toEqual({ width: 30, height: 180 })
  })

  it('texto claro em capa escura e escuro em capa clara', () => {
    expect(inkOn('#1F3A5F')).toBe('white')
    expect(inkOn('#E8E2D0')).toBe('var(--ink-dark)')
  })

  it('mistura duas cores na proporção pedida', () => {
    expect(mixHex('#ffffff', '#000000', 1)).toBe('#ffffff')
    expect(mixHex('#ffffff', '#000000', 0)).toBe('#000000')
    expect(mixHex('#9E1F52', '#FFA6C6', 0.5)).toBe('#cf638c')
  })
})
