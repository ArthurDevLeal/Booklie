import { describe, expect, it } from 'vitest'
import { addDays, diffDays, formatDay, today, weekStart } from './day'

describe('day', () => {
  it('hoje depende do fuso: 01:30 UTC ainda é ontem em São Paulo', () => {
    const now = new Date('2026-10-29T01:30:00Z')
    expect(today('UTC', now)).toBe('2026-10-29')
    expect(today('America/Sao_Paulo', now)).toBe('2026-10-28')
  })

  it('fuso inválido cai em São Paulo em vez de quebrar', () => {
    expect(today('Foo/Bar', new Date('2026-10-29T01:30:00Z'))).toBe('2026-10-28')
  })

  it('soma e diferença de dias atravessando mês e ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(diffDays('2026-11-06', '2026-10-28')).toBe(9)
  })

  it('formata o dia como no canvas', () => {
    expect(formatDay('2026-10-28')).toBe('28 de out')
    expect(formatDay('2026-05-01')).toBe('1 de mai')
  })

  it('a semana começa na segunda', () => {
    expect(weekStart('2026-10-28')).toBe('2026-10-26') // quarta
    expect(weekStart('2026-10-26')).toBe('2026-10-26') // segunda
    expect(weekStart('2026-11-01')).toBe('2026-10-26') // domingo
  })
})
