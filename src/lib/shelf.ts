// A estante derivada do Dexie: cada livro com a sua leitura atual e os registros dela.
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Book, type Reading, type ReadingLog } from './db'
import { spineSize } from './covers'
import { diffDays } from './day'

export type ShelfItem = { book: Book; reading: Reading; logs: ReadingLog[] }

/** Leitura atual = a de maior reading_number (PRD §4.4); empate (releitura criada em dois aparelhos): a mais nova. */
const newer = (a: Reading, b: Reading) =>
  a.reading_number !== b.reading_number ? a.reading_number > b.reading_number : byTime(a.created_at, b.created_at) > 0

/** Compara instantes: o servidor devolve "+00:00" com microssegundos e o app grava "Z" com milissegundos. */
export const byTime = (a: string, b: string) => Date.parse(a) - Date.parse(b)

export function buildShelf(books: Book[], readings: Reading[], logs: ReadingLog[]): ShelfItem[] {
  const current = new Map<string, Reading>()
  for (const r of readings) {
    if (r.deleted_at) continue
    const seen = current.get(r.book_id)
    if (!seen || newer(r, seen)) current.set(r.book_id, r)
  }
  const logsByReading = new Map<string, ReadingLog[]>()
  for (const l of logs) {
    if (l.deleted_at) continue
    let list = logsByReading.get(l.reading_id)
    if (!list) logsByReading.set(l.reading_id, (list = []))
    list.push(l)
  }
  return books.flatMap((book) => {
    const reading = current.get(book.id)
    return !book.deleted_at && reading ? [{ book, reading, logs: logsByReading.get(reading.id) ?? [] }] : []
  })
}

export function useShelf() {
  return useLiveQuery(async () => {
    const [books, readings, logs] = await Promise.all([db.books.toArray(), db.readings.toArray(), db.reading_logs.toArray()])
    return buildShelf(books, readings, logs)
  }, [])
}

/** Dia do último registro (ou o início): ordena os "Lendo" pelo lido por último. */
export const lastLog = (i: ShelfItem) => i.logs.reduce((max, l) => (l.logged_on > max ? l.logged_on : max), i.reading.started_on ?? '')

/** "Última leitura hoje", "ontem", "há N dias". */
export function lastReadLabel(logs: Pick<ReadingLog, 'logged_on'>[], today: string) {
  const last = logs.reduce<string | undefined>((max, l) => (!max || l.logged_on > max ? l.logged_on : max), undefined)
  if (!last) return 'Ainda sem registros'
  const days = diffDays(today, last)
  return days <= 0 ? 'Última leitura hoje' : days === 1 ? 'Última leitura ontem' : `Última leitura há ${days} dias`
}

/** Busca na estante sem ligar para acento e maiúscula. */
const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
export const matches = (book: Pick<Book, 'title' | 'authors'>, term: string) =>
  plain([book.title, ...book.authors].join(' ')).includes(plain(term.trim()))

/** Quebra as lombadas em fileiras que cabem na largura da prateleira (gap de 4 px). */
export function shelfRows(items: ShelfItem[], maxWidth: number, gap = 4) {
  const rows: ShelfItem[][] = []
  let width = 0
  for (const item of items) {
    const w = spineSize(item.book.page_count, item.book.id).width
    const last = rows.at(-1)
    if (last && width + gap + w <= maxWidth) {
      last.push(item)
      width += gap + w
    } else {
      rows.push([item])
      width = w
    }
  }
  return rows
}

// ===== coleções (funções puras; a escrita fica em collections.ts) =====

/** Tira ou põe o livro; quem entra vai para o fim (a ordem é a de chegada). */
export const toggled = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])

/** Só os livros que ainda existem: um livro excluído some da coleção sem precisar reescrevê-la. */
export const alive = (ids: string[], existing: Set<string>) => ids.filter((id) => existing.has(id))
