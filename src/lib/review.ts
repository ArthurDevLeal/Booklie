// Retrospectiva do ano (estilo Wrapped): números do ano tirados do Dexie, como funções puras.
import type { Book, Quote, Reading, ReadingLog } from './db'
import { diffDays } from './day'
import { streak } from './reading'

export type ReviewInput = { books: Book[]; readings: Reading[]; logs: ReadingLog[]; quotes: Quote[]; today: string }

export type Review = {
  year: number
  /** Leituras terminadas no ano (releitura conta), da primeira à última. */
  finished: { book: Book; reading: Reading }[]
  pages: number
  daysRead: number
  longestStreak: number
  /** Páginas por mês, janeiro a dezembro. */
  months: number[]
  bestMonth: number | null
  favorite: { book: Book; reading: Reading } | null
  biggest: Book | null
  fastest: { book: Book; days: number } | null
  topAuthor: { name: string; books: number } | null
  quote: { quote: Quote; book: Book } | null
}

export function yearReview({ books, readings, logs, quotes, today }: ReviewInput, year: number): Review {
  const prefix = `${year}-`
  const byId = new Map(books.filter((b) => !b.deleted_at).map((b) => [b.id, b]))
  const readingById = new Map(readings.map((r) => [r.id, r]))
  // registro de livro apagado não conta, como na estante
  const yearLogs = logs.filter((l) => !l.deleted_at && l.logged_on.startsWith(prefix) && byId.has(readingById.get(l.reading_id)?.book_id ?? ''))

  const finished = readings
    .filter((r) => !r.deleted_at && r.status === 'finished' && r.finished_on?.startsWith(prefix) && byId.has(r.book_id))
    .sort((a, b) => a.finished_on!.localeCompare(b.finished_on!))
    .map((reading) => ({ book: byId.get(reading.book_id)!, reading }))

  const months = Array.from({ length: 12 }, () => 0)
  for (const l of yearLogs) months[Number(l.logged_on.slice(5, 7)) - 1] += l.pages
  const clamped = months.map((m) => Math.max(m, 0))
  const best = Math.max(...clamped)

  // nota mais alta; empate: a terminada por último
  const favorite = finished.filter((f) => f.reading.rating != null).reduce<Review['favorite']>((top, f) => (!top || f.reading.rating! >= top.reading.rating! ? f : top), null)
  const biggest = finished.reduce<Book | null>((top, f) => (!top || f.book.page_count > top.page_count ? f.book : top), null)
  const fastest = finished
    .filter((f) => f.reading.started_on)
    .map((f) => ({ book: f.book, days: diffDays(f.reading.finished_on!, f.reading.started_on!) + 1 }))
    .reduce<Review['fastest']>((top, f) => (!top || f.days < top.days ? f : top), null)

  const authors = new Map<string, number>()
  for (const f of finished) for (const a of f.book.authors) authors.set(a, (authors.get(a) ?? 0) + 1)
  const [author] = [...authors].sort((a, b) => b[1] - a[1])
  // autor só vale destaque se apareceu mais de uma vez
  const topAuthor = author && author[1] >= 2 ? { name: author[0], books: author[1] } : null

  const yearQuotes = quotes.filter((q) => !q.deleted_at && q.created_at.startsWith(prefix) && byId.has(q.book_id) && q.text)
  // o trecho digitado mais longo: costuma ser o que ela mais quis guardar
  const q = yearQuotes.sort((a, b) => (b.text?.length ?? 0) - (a.text?.length ?? 0))[0]

  const end = `${year}-12-31` < today ? `${year}-12-31` : today
  return {
    year,
    finished,
    pages: Math.max(clamped.reduce((t, m) => t + m, 0), 0),
    daysRead: new Set(yearLogs.filter((l) => l.pages > 0).map((l) => l.logged_on)).size,
    longestStreak: streak(yearLogs, end).longest,
    months: clamped,
    bestMonth: best > 0 ? clamped.indexOf(best) : null,
    favorite,
    biggest,
    fastest,
    topAuthor,
    quote: q ? { quote: q, book: byId.get(q.book_id)! } : null,
  }
}

/** Tem o que contar? Sem livro terminado nem página lida, a retrospectiva nem aparece. */
export const hasReview = (r: Review) => r.finished.length > 0 || r.pages > 0
