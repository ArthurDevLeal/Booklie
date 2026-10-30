import { describe, expect, it } from 'vitest'
import { challenges, earned, REWARD, type AchievementData } from './achievements'
import type { Book, Reading, ReadingLog } from './db'

const book = (id: string, page_count = 200) => ({ id, title: id, authors: [], page_count, deleted_at: null }) as unknown as Book
const reading = (id: string, book_id: string, extra: Partial<Reading> = {}) =>
  ({ id, book_id, reading_number: 1, status: 'finished', finished_on: '2026-10-10', target_end_on: null, deleted_at: null, ...extra }) as Reading
const log = (logged_on: string, pages = 10) => ({ id: logged_on, reading_id: 'r', logged_on, pages, deleted_at: null }) as ReadingLog

const data = (extra: Partial<AchievementData> = {}): AchievementData => ({
  books: [],
  readings: [],
  logs: [],
  quotes: [],
  collections: [],
  profile: undefined,
  today: '2026-10-29', // quinta
  ...extra,
})

describe('selos', () => {
  it('nada feito, nada ganho (sem meta do ano não tem desafio do ano)', () => {
    expect(earned(data())).toEqual([])
  })

  it('primeiro livro e livrão; livro apagado não conta', () => {
    const keys = earned(data({ books: [book('a', 600), { ...book('b'), deleted_at: 'x' } as Book], readings: [reading('r1', 'a'), reading('r2', 'b')] })).map((e) => e.key)
    expect(keys).toContain('badge:first_book')
    expect(keys).toContain('badge:big_book')
    expect(keys).not.toContain('badge:books_5')
  })
})

describe('desafios', () => {
  it('semana: 5 dias com leitura de seg a dom; a chave é a segunda', () => {
    const logs = ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29'].map((d) => log(d))
    const [week] = challenges(data({ logs }))
    expect(week).toMatchObject({ key: 'week:2026-10-26', value: 4, done: false, endsOn: '2026-11-01' })
    expect(challenges(data({ logs: [...logs, log('2026-10-25'), log('2026-10-29', 5)] }))[0].done).toBe(false) // domingo anterior e dia repetido não contam
    expect(challenges(data({ logs: [...logs, log('2026-10-30')], today: '2026-10-30' }))[0].done).toBe(true)
  })

  it('mês: 2 livros terminados no mês; ano: meta escolhida', () => {
    const readings = [reading('r1', 'a'), reading('r2', 'b', { finished_on: '2026-10-20' }), reading('r3', 'c', { finished_on: '2026-09-01' })]
    const [, month, year] = challenges(data({ readings, profile: { year_goal: 3 } }))
    expect(month).toMatchObject({ key: 'month:2026-10', done: true, endsOn: '2026-10-31' })
    expect(year).toMatchObject({ key: 'year:2026', value: 3, goal: 3, done: true })
    expect(earned(data({ readings, profile: { year_goal: 3 } })).find((e) => e.key === 'year:2026')?.points).toBe(REWARD.year)
  })

  it('dezembro fecha no dia 31', () => {
    expect(challenges(data({ today: '2026-12-15' }))[1].endsOn).toBe('2026-12-31')
  })
})
