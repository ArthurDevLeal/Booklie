import { describe, expect, it } from 'vitest'
import { byDay, duration, visits, type Activity } from './activity'

const ev = (kind: Activity['kind'], at: string, extra: Partial<Activity> = {}): Activity => ({
  day: at.slice(0, 10),
  at,
  kind,
  minutes: null,
  pages: null,
  title: null,
  ...extra,
})

describe('visits', () => {
  it('junta abriu e fechou, em qualquer ordem de chegada', () => {
    const rows = [ev('close', '2026-10-30T21:40:00Z'), ev('open', '2026-10-30T21:03:00Z')]
    expect(visits(rows)).toEqual([{ day: '2026-10-30', start: '2026-10-30T21:03:00Z', end: '2026-10-30T21:40:00Z', minutes: 37 }])
  })

  it('abriu sem fechar vira visita aberta, e o próximo abriu começa outra', () => {
    const rows = [ev('open', '2026-10-30T10:00:00Z'), ev('open', '2026-10-30T12:00:00Z'), ev('close', '2026-10-30T12:10:00Z'), ev('open', '2026-10-30T20:00:00Z')]
    expect(visits(rows).map((v) => [v.end, v.minutes])).toEqual([
      [null, 0],
      ['2026-10-30T12:10:00Z', 10],
      [null, 0],
    ])
  })

  it('fechou sem abrir (antes do período) fica de fora', () => {
    expect(visits([ev('close', '2026-10-30T10:00:00Z')])).toEqual([])
  })
})

describe('byDay', () => {
  it('soma app, timer e páginas por dia, mais novo primeiro; visita conta no dia em que abriu', () => {
    const rows = [
      ev('open', '2026-10-29T23:50:00Z'),
      ev('close', '2026-10-30T00:10:00Z'),
      ev('timer', '2026-10-30T09:00:00Z', { minutes: 30 }),
      ev('pages', '2026-10-30T09:31:00Z', { pages: 20, title: 'Duna' }),
      ev('pages', '2026-10-30T09:40:00Z', { pages: -5, title: 'Duna' }),
    ]
    const [d30, d29] = byDay(rows)
    expect(d30).toMatchObject({ day: '2026-10-30', appMinutes: 0, timerMinutes: 30, pages: 15 })
    expect(d30.rows).toHaveLength(3)
    expect(d29).toMatchObject({ day: '2026-10-29', appMinutes: 20, visits: [{ minutes: 20 }] })
  })
})

describe('duration', () => {
  it('formata minutos e horas', () => {
    expect(duration(5)).toBe('5 min')
    expect(duration(60)).toBe('1 h')
    expect(duration(95)).toBe('1 h 35 min')
  })
})
