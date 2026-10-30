import { describe, expect, it } from 'vitest'
import type { Book, Quote, Reading, ReadingLog } from './db'
import { hasReview, yearReview } from './review'

const book = (id: string, page_count = 200, authors = ['Autora']) => ({ id, title: id, authors, page_count, deleted_at: null }) as unknown as Book
const reading = (id: string, book_id: string, extra: Partial<Reading> = {}) =>
  ({ id, book_id, reading_number: 1, status: 'finished', started_on: '2026-03-01', finished_on: '2026-03-10', rating: null, deleted_at: null, ...extra }) as Reading
const log = (id: string, reading_id: string, logged_on: string, pages: number) => ({ id, reading_id, logged_on, pages, deleted_at: null }) as ReadingLog

describe('retrospectiva', () => {
  const books = [book('a', 300), book('b', 650, ['Outra']), book('c', 120), { ...book('x'), deleted_at: 'apagado' } as Book]
  const readings = [
    reading('ra', 'a', { rating: 4.5, started_on: '2026-01-02', finished_on: '2026-01-20' }),
    reading('rb', 'b', { rating: 4.5, started_on: '2026-02-01', finished_on: '2026-05-01' }),
    reading('rc', 'c', { started_on: '2026-06-01', finished_on: '2026-06-03' }),
    reading('rx', 'x', { finished_on: '2026-07-01' }),
    reading('old', 'a', { finished_on: '2025-12-30' }),
  ]
  const logs = [log('1', 'ra', '2026-01-02', 100), log('2', 'ra', '2026-01-03', 200), log('3', 'rb', '2026-04-10', 50), log('4', 'rb', '2026-04-10', -20), log('5', 'rx', '2026-07-01', 999)]
  const quotes = [{ id: 'q', book_id: 'b', text: 'Um trecho bonito', created_at: '2026-04-11T10:00:00Z', deleted_at: null } as Quote]
  const r = yearReview({ books, readings, logs, quotes, today: '2026-10-29' }, 2026)

  it('livros do ano em ordem, sem apagados nem de outro ano', () => {
    expect(r.finished.map((f) => f.book.id)).toEqual(['a', 'b', 'c'])
  })

  it('páginas e meses descontam correção e ignoram livro apagado', () => {
    expect(r.pages).toBe(330)
    expect(r.months[0]).toBe(300)
    expect(r.months[3]).toBe(30)
    expect(r.bestMonth).toBe(0)
    expect(r.daysRead).toBe(3)
    expect(r.longestStreak).toBe(2)
  })

  it('destaques: favorito no empate é o mais recente, maior, mais rápido', () => {
    expect(r.favorite?.book.id).toBe('b')
    expect(r.biggest?.id).toBe('b')
    expect(r.fastest).toMatchObject({ days: 3 })
    expect(r.fastest?.book.id).toBe('c')
    expect(r.topAuthor).toEqual({ name: 'Autora', books: 2 })
    expect(r.quote?.book.id).toBe('b')
  })

  it('ano vazio não tem retrospectiva', () => {
    expect(hasReview(yearReview({ books, readings, logs, quotes, today: '2026-10-29' }, 2024))).toBe(false)
    expect(hasReview(r)).toBe(true)
  })
})
