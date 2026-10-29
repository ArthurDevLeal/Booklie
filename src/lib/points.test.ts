import { describe, expect, it } from 'vitest'
import { canAfford, card, nextMilestone } from './points'

// casos L3 e L5 do PRD §6 (os mesmos de supabase/tests/shop.sql), pelo lado da tela
describe('cartão da lojinha', () => {
  it('com saldo, nada de dívida e o limite inteiro somado ao saldo', () => {
    expect(card(170, 800)).toEqual({ debt: 0, available: 970, usedPct: 0 })
  })

  it('L3: gastar além do saldo vira dívida e usa o limite', () => {
    expect(canAfford(170, 800, 900)).toBe(true)
    expect(card(-730, 800)).toEqual({ debt: 730, available: 70, usedPct: 91 })
    expect(canAfford(-730, 800, 300)).toBe(false)
    expect(canAfford(-730, 800, 70)).toBe(true)
  })

  it('L5: páginas novas pagam a dívida antes de virar saldo', () => {
    expect(card(-730 + 200, 800).debt).toBe(530)
    expect(card(-530 + 600, 800)).toEqual({ debt: 0, available: 870, usedPct: 0 })
  })

  it('limite zero: sem crédito', () => {
    expect(canAfford(50, 0, 60)).toBe(false)
    expect(card(0, 0)).toEqual({ debt: 0, available: 0, usedPct: 0 })
  })

  it('próximo marco', () => {
    expect(nextMilestone(-200)).toBe(100)
    expect(nextMilestone(100)).toBe(500)
    expect(nextMilestone(2000)).toBeNull()
  })
})
