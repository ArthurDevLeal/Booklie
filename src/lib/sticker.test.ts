import { describe, expect, it } from 'vitest'
import { allowedHost } from '../../api/capa'
import type { Book, Reading, ReadingLog } from './db'
import { cardDates, stickerStats } from './sticker'

const HOJE = '2026-10-29'
const book = { id: 'b1', title: 'Duna', page_count: 200 } as Book
const reading = (extra: Partial<Reading> = {}) => ({ id: 'r1', book_id: 'b1', status: 'reading', target_end_on: null, rating: null, finished_on: null, deleted_at: null, ...extra }) as Reading
const log = (logged_on: string, pages: number, reading_id = 'r1') => ({ id: `${logged_on}${pages}`, reading_id, logged_on, pages, deleted_at: null }) as ReadingLog

const keys = (stats: ReturnType<typeof stickerStats>) => stats.map((s) => `${s.key}${s.on ? '+' : ''}`)

describe('números do adesivo', () => {
  it('lendo, leu hoje e ontem: progresso, hoje e sequência ligados', () => {
    const logs = [log('2026-10-28', 40), log(HOJE, 24)]
    const stats = stickerStats({ book, reading: reading(), logs, allLogs: logs, readings: [reading()], today: HOJE })
    expect(keys(stats)).toEqual(['progress+', 'today+', 'streak+'])
    expect(stats[0]).toMatchObject({ value: '32%', phrase: 'página 64 de 200' })
    expect(stats[1]).toMatchObject({ value: '24', phrase: 'páginas hoje' })
    expect(stats[2]).toMatchObject({ value: '2', unit: 'dias' })
  })

  it('não leu hoje nem tem sequência: só o progresso', () => {
    const stats = stickerStats({ book, reading: reading(), logs: [], allLogs: [], readings: [reading()], today: HOJE })
    expect(keys(stats)).toEqual(['progress+'])
    expect(stats[0].value).toBe('0%')
  })

  it('terminado com nota: 100%, tempo e nota ligados; hoje, sequência e livros no ano desligados', () => {
    const done = reading({ status: 'finished', started_on: '2026-10-18', finished_on: HOJE, rating: 4.5 })
    const logs = [log(HOJE, 200)]
    const stats = stickerStats({ book, reading: done, logs, allLogs: logs, readings: [done], today: HOJE })
    expect(keys(stats)).toEqual(['progress+', 'time+', 'today', 'streak', 'rating+', 'year'])
    expect(stats.find((s) => s.key === 'time')).toMatchObject({ value: '12', unit: 'dias' })
    expect(stats.find((s) => s.key === 'rating')?.value).toBe('4,5')
    expect(stats.find((s) => s.key === 'year')).toMatchObject({ value: '1', phrase: 'livro em 2026' })
  })

  it('terminado sem started_on: conta do primeiro registro; sem registro, sem tempo', () => {
    const done = reading({ status: 'finished', started_on: null, finished_on: HOJE })
    const logs = [log(HOJE, 100), log('2026-10-29', 100)]
    expect(stickerStats({ book, reading: done, logs, allLogs: logs, readings: [done], today: HOJE }).find((s) => s.key === 'time')).toMatchObject({ value: '1', unit: 'dia' })
    expect(keys(stickerStats({ book, reading: done, logs: [], allLogs: [], readings: [done], today: HOJE }))).not.toContain('time+')
  })

  it('comentário só entra terminado e com texto', () => {
    const done = reading({ status: 'finished', finished_on: HOJE, review: '  Amei a Nora.  ' })
    expect(stickerStats({ book, reading: done, logs: [], allLogs: [], readings: [done], today: HOJE }).find((s) => s.key === 'review')).toMatchObject({ value: 'Amei a Nora.', on: true })
    const blank = reading({ status: 'finished', finished_on: HOJE, review: '   ' })
    expect(keys(stickerStats({ book, reading: blank, logs: [], allLogs: [], readings: [blank], today: HOJE }))).not.toContain('review+')
  })

  it('datas da Ficha: começo, fim e carimbo; lendo não tem Ficha', () => {
    const done = reading({ status: 'finished', started_on: '2026-10-18', finished_on: HOJE })
    expect(cardDates(done, [])).toEqual({ start: '18 de out', end: '29 de out', stamp: '29 OUT 2026' })
    expect(cardDates(reading({ status: 'finished', started_on: null, finished_on: HOJE }), [])?.start).toBeNull()
    expect(cardDates(reading(), [])).toBeNull()
  })

  it('meta de hoje feita aparece como opção', () => {
    const withGoal = reading({ target_end_on: '2026-11-07' })
    const logs = [log(HOJE, 20)]
    const stats = stickerStats({ book, reading: withGoal, logs, allLogs: logs, readings: [withGoal], today: HOJE })
    expect(keys(stats)).toContain('goal')
  })
})

describe('proxy de capa', () => {
  it('só os sites de capa', () => {
    expect(allowedHost('books.google.com')).toBe(true)
    expect(allowedHost('ia800.us.archive.org')).toBe(true)
    expect(allowedHost('covers.openlibrary.org')).toBe(true)
    expect(allowedHost('evilbooks.google.com.attacker.io')).toBe(false)
    expect(allowedHost('notarchive.org')).toBe(false)
    expect(allowedHost('localhost')).toBe(false)
  })
})

describe('adesivo da citação', async () => {
  const { attribution } = await import('./quoteSticker')
  it('autor e página sem ponto do meio', () => {
    expect(attribution({ authors: ['Matt Haig'] }, 142)).toBe('Matt Haig, página 142')
    expect(attribution({ authors: [] }, 7)).toBe('Página 7')
    expect(attribution({ authors: ['A', 'B'] }, null)).toBe('A, B')
  })
})
