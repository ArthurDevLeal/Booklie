import { spineColor } from './covers'
import { db, save, type Book, type PendingUpload } from './db'
import { supabase } from './supabase'
import { sync } from './sync'

export const BUCKET = 'book-images'
const MAX_SIDE = 1200

/** Foto da câmera → JPEG 0,8 com no máximo 1200 px no maior lado (ARCHITECTURE §6). */
export async function shrink(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    // <img> respeita a orientação EXIF da foto do iPhone
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) })
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('foto vazia'))), 'image/jpeg', 0.8))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Guarda a foto (já reduzida) para o sync enviar. A da capa também vira a cor da lombada. */
export async function addPhoto(bookId: string, kind: PendingUpload['kind'], blob: Blob) {
  await db.pending_uploads.put({ id: `${bookId}:${kind}`, book_id: bookId, kind, blob, taken_at: Date.now() })
  if (kind === 'cover') {
    const url = URL.createObjectURL(blob)
    const book = await db.books.get(bookId)
    // mesma origem (blob:), então o canvas nunca fica "tainted"
    if (book) await save('books', { ...book, spine_color: await spineColor(url, book.title) })
    URL.revokeObjectURL(url)
  }
  void sync()
}

/** Endereço público da foto no Storage (bucket público, caminho com uuid). */
export const photoUrl = (path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl

/**
 * Parte do sync: envia as fotos pendentes e grava o caminho no livro (que sobe no push logo depois).
 * Nome com o horário da foto em vez de upsert + ?v=: a URL só muda quando a foto muda, e o cache offline continua valendo.
 */
export async function uploadPhotos() {
  for (const photo of await db.pending_uploads.toArray()) {
    const book = await db.books.get(photo.book_id)
    if (!book || book.deleted_at) {
      await db.pending_uploads.delete(photo.id)
      continue
    }
    if (photo.kind === 'quote') {
      await uploadQuotePhoto(photo, book)
      continue
    }
    const path = `${book.user_id}/${book.id}/${photo.kind}-${photo.taken_at}.jpg`
    const { error } = await supabase.storage.from(BUCKET).upload(path, photo.blob, { contentType: 'image/jpeg', upsert: true })
    if (error) throw error

    const column = photo.kind === 'cover' ? 'cover_path' : 'spine_path'
    const current = (await db.books.get(book.id))!
    const old = current[column]
    await save('books', { ...current, [column]: path })
    // só tira da fila se não chegou outra foto durante o envio
    await db.transaction('rw', db.pending_uploads, async () => {
      if ((await db.pending_uploads.get(photo.id))?.taken_at === photo.taken_at) await db.pending_uploads.delete(photo.id)
    })
    if (old && old !== path) void supabase.storage.from(BUCKET).remove([old]) // a antiga sobra no bucket se falhar; inofensivo
  }
}

/** Foto da citação: mesma pasta do livro, grava o caminho na citação (que sobe no push logo depois). */
async function uploadQuotePhoto(photo: PendingUpload, book: Book) {
  const quote = photo.quote_id ? await db.quotes.get(photo.quote_id) : undefined
  if (!quote || quote.deleted_at) {
    await db.pending_uploads.delete(photo.id)
    return
  }
  const path = `${book.user_id}/${book.id}/quote-${quote.id}-${photo.taken_at}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(path, photo.blob, { contentType: 'image/jpeg', upsert: true })
  if (error) throw error
  const current = (await db.quotes.get(quote.id))!
  await save('quotes', { ...current, photo_path: path })
  await db.pending_uploads.delete(photo.id)
}

/** Capa a mostrar: a foto dela tem prioridade sobre a capa da busca. */
export const coverOf = (book: Pick<Book, 'cover_path' | 'cover_url'>) => (book.cover_path ? photoUrl(book.cover_path) : (book.cover_url ?? undefined))

/** Capa para ocupar a largura da tela: a miniatura do Google Books tem 128 px; `fife=w800` pede a de 800. */
export const largeCover = (url: string) => (url.startsWith('https://books.google.com/') ? `${url}&fife=w800` : url)
