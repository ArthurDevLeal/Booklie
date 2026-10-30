// Coleções (PRD Futuro → v1.2): listas que ela cria. A UI lê daqui e escreve por save(), como o resto.
import { useLiveQuery } from 'dexie-react-hooks'
import { db, save, type Collection } from './db'
import { currentUserId } from './sync'
import { byTime, toggled } from './shelf'
import { clip } from './text'

export const MAX_NAME = 60

export function useCollections() {
  return useLiveQuery(
    async () => (await db.collections.toArray()).filter((c) => !c.deleted_at).sort((a, b) => byTime(a.created_at, b.created_at)),
    [],
  )
}

export async function createCollection(name: string, book_ids: string[] = []) {
  const now = new Date().toISOString()
  return save('collections', {
    id: crypto.randomUUID(),
    user_id: await currentUserId(),
    name: clip(name.trim(), MAX_NAME),
    book_ids,
    created_at: now,
    deleted_at: null,
  })
}

/** Relê antes de gravar: dois toques rápidos não se atropelam com a versão velha da tela. */
export async function toggleBook(collectionId: string, bookId: string) {
  const c = await db.collections.get(collectionId)
  if (c) await save('collections', { ...c, book_ids: toggled(c.book_ids, bookId) })
}

export const renameCollection = (c: Collection, name: string) => save('collections', { ...c, name: clip(name.trim(), MAX_NAME) })
