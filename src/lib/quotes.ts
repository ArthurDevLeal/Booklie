// Citações: trechos que ela guarda dos livros, digitados ou fotografados da página (e recortados no Recortar).
import { useLiveQuery } from 'dexie-react-hooks'
import { db, remove, save, type Book, type Quote } from './db'
import { photoUrl } from './photos'
import { currentUserId, sync } from './sync'
import { byTime } from './shelf'
import { clip } from './text'

export const MAX_QUOTE = 2000

/** Citação pronta para mostrar: com o livro e a foto (a do Storage ou, antes de subir, a que está na fila). */
export type QuoteItem = { quote: Quote; book: Book; photo: string | undefined }

// blob: da fila reaproveitado entre renders; muda só quando a foto muda (taken_at)
const local = new Map<string, string>()
const localUrl = (key: string, blob: Blob) => {
  let url = local.get(key)
  if (!url) local.set(key, (url = URL.createObjectURL(blob)))
  return url
}

/** Citações de um livro (ou de todos, sem bookId), da mais nova para a mais antiga. */
export function useQuotes(bookId?: string) {
  return useLiveQuery(async (): Promise<QuoteItem[]> => {
    const quotes = (bookId ? await db.quotes.where('book_id').equals(bookId).toArray() : await db.quotes.toArray()).filter((q) => !q.deleted_at)
    const books = new Map((await db.books.bulkGet([...new Set(quotes.map((q) => q.book_id))])).filter((b): b is Book => !!b && !b.deleted_at).map((b) => [b.id, b]))
    const pending = new Map((await db.pending_uploads.where('id').anyOf(quotes.map((q) => `${q.id}:quote`)).toArray()).map((p) => [p.quote_id, p]))
    return quotes
      .filter((q) => books.has(q.book_id))
      .sort((a, b) => byTime(b.created_at, a.created_at))
      .map((quote) => {
        const p = pending.get(quote.id)
        const photo = p ? localUrl(`${p.id}:${p.taken_at}`, p.blob) : quote.photo_path ? photoUrl(quote.photo_path) : undefined
        return { quote, book: books.get(quote.book_id)!, photo }
      })
  }, [bookId])
}

type Draft = { text: string; page: string; photo: Blob | null }

/** Cria ou edita. A foto entra na fila do sync (funciona offline) e o caminho chega na citação depois do envio. */
export async function saveQuote(book: Pick<Book, 'id'>, draft: Draft, existing?: Quote) {
  const page = Number(draft.page)
  const quote = await save('quotes', {
    ...(existing ?? { id: crypto.randomUUID(), user_id: await currentUserId(), book_id: book.id, photo_path: null, created_at: new Date().toISOString(), deleted_at: null }),
    text: clip(draft.text.trim(), MAX_QUOTE) || null,
    page: Number.isInteger(page) && page >= 1 ? page : null,
  })
  if (draft.photo) {
    await db.pending_uploads.put({ id: `${quote.id}:quote`, book_id: book.id, kind: 'quote', quote_id: quote.id, blob: draft.photo, taken_at: Date.now() })
    void sync()
  }
  return quote
}

export async function deleteQuote(quote: Quote) {
  await db.pending_uploads.delete(`${quote.id}:quote`)
  await remove('quotes', quote.id)
}

/** Precisa de um dos dois: texto ou foto. */
export const canSave = (d: Draft, hasPhoto: boolean) => d.text.trim().length > 0 || !!d.photo || hasPhoto
