import { describe, expect, it, vi } from 'vitest'
import type { Book, Reading, ReadingLog } from './db'

vi.mock('./supabase', () => ({ supabase: {} }))
const { alive, buildShelf, lastReadLabel, matches, shelfRows, toggled } = await import('./shelf')

const book = (id: string, extra: Partial<Book> = {}) => ({ id, title: id, authors: [], deleted_at: null, ...extra }) as Book
const reading = (id: string, book_id: string, reading_number: number, extra: Partial<Reading> = {}) =>
  ({ id, book_id, reading_number, status: 'reading', created_at: '2026-10-01', deleted_at: null, ...extra }) as Reading
const log = (reading_id: string, logged_on: string, extra: Partial<ReadingLog> = {}) =>
  ({ id: `${reading_id}-${logged_on}`, reading_id, logged_on, pages: 5, deleted_at: null, ...extra }) as ReadingLog

describe('buildShelf', () => {
  it('usa a leitura de maior número (releitura) e só os registros dela', () => {
    const [item] = buildShelf(
      [book('b1')],
      [reading('r1', 'b1', 1, { status: 'finished' }), reading('r2', 'b1', 2)],
      [log('r1', '2026-01-01'), log('r2', '2026-10-01')],
    )
    expect(item.reading.id).toBe('r2')
    expect(item.logs.map((l) => l.reading_id)).toEqual(['r2'])
  })

  it('ignora livro, leitura e registro apagados', () => {
    const shelf = buildShelf(
      [book('b1'), book('b2', { deleted_at: 'x' })],
      [reading('r1', 'b1', 1), reading('r9', 'b1', 2, { deleted_at: 'x' }), reading('r2', 'b2', 1)],
      [log('r1', '2026-10-01', { deleted_at: 'x' })],
    )
    expect(shelf.map((i) => [i.book.id, i.reading.id, i.logs.length])).toEqual([['b1', 'r1', 0]])
  })

  it('livro sem leitura não aparece', () => {
    expect(buildShelf([book('b1')], [], [])).toEqual([])
  })
})

describe('lastReadLabel', () => {
  it('hoje, ontem, há N dias e sem registros', () => {
    expect(lastReadLabel([{ logged_on: '2026-10-29' }], '2026-10-29')).toBe('Última leitura hoje')
    expect(lastReadLabel([{ logged_on: '2026-10-28' }], '2026-10-29')).toBe('Última leitura ontem')
    expect(lastReadLabel([{ logged_on: '2026-10-20' }, { logged_on: '2026-10-25' }], '2026-10-29')).toBe('Última leitura há 4 dias')
    expect(lastReadLabel([], '2026-10-29')).toBe('Ainda sem registros')
  })
})

describe('matches', () => {
  it('acha por título ou autor, sem acento nem maiúscula', () => {
    const b = { title: 'Grande Sertão: Veredas', authors: ['João Guimarães Rosa'] }
    expect(matches(b, 'sertao')).toBe(true)
    expect(matches(b, 'GUIMARAES')).toBe(true)
    expect(matches(b, 'clarice')).toBe(false)
  })
})

describe('shelfRows', () => {
  it('enche a fileira até a largura e abre outra', () => {
    // 900+ páginas = lombada de 56 px; 5 cabem em 300 px (5*56 + 4*4 = 296)
    const items = Array.from({ length: 7 }, (_, i) => ({ book: book(`b${i}`, { page_count: 1000 }) }) as never)
    expect(shelfRows(items, 300).map((r) => r.length)).toEqual([5, 2])
    expect(shelfRows([], 300)).toEqual([])
  })
})

describe('coleções', () => {
  it('põe no fim e tira sem mexer na ordem', () => {
    expect(toggled(['a', 'b'], 'c')).toEqual(['a', 'b', 'c'])
    expect(toggled(['a', 'b', 'c'], 'b')).toEqual(['a', 'c'])
  })
  it('ignora livros excluídos', () => {
    expect(alive(['a', 'b', 'c'], new Set(['a', 'c']))).toEqual(['a', 'c'])
  })
})
