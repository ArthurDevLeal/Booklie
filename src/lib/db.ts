import Dexie, { type EntityTable } from 'dexie'
import { sync } from './sync'

// Mesmas colunas do Postgres (DATA_MODEL §2), em snake_case, sem conversão.
type Synced = {
  id: string
  user_id: string
  updated_at: string
  synced_at?: string // só o servidor preenche
  deleted_at: string | null
}

export type Profile = Synced & {
  nickname: string
  timezone: string
  reminder_enabled: boolean
  reminder_time: string
  last_reminder_on?: string | null // só a Edge Function escreve
  onboarded: boolean
}

export type Book = Synced & {
  source: 'openlibrary' | 'googlebooks' | 'manual'
  source_id: string | null
  isbn13: string | null
  title: string
  authors: string[]
  publisher: string | null
  published_year: number | null
  synopsis: string | null
  subjects: string[]
  page_count: number
  cover_url: string | null
  cover_path: string | null
  spine_path: string | null
  spine_color: string | null
  created_at: string
}

export type Reading = Synced & {
  book_id: string
  reading_number: number
  status: 'want' | 'reading' | 'finished' | 'abandoned'
  started_on: string | null
  target_end_on: string | null
  finished_on: string | null
  rating: number | null
  review: string | null
  created_at: string
}

export type ReadingLog = Synced & {
  reading_id: string
  logged_on: string
  pages: number
  created_at: string
}

export type Rows = { profiles: Profile; books: Book; readings: Reading; reading_logs: ReadingLog }
export type SyncedTable = keyof Rows
// ordem das foreign keys: o push respeita essa sequência
export const SYNCED_TABLES: SyncedTable[] = ['profiles', 'books', 'readings', 'reading_logs']

export const db = new Dexie('booklie') as Dexie & {
  profiles: EntityTable<Profile, 'id'>
  books: EntityTable<Book, 'id'>
  readings: EntityTable<Reading, 'id'>
  reading_logs: EntityTable<ReadingLog, 'id'>
  outbox: EntityTable<{ seq: number; table: SyncedTable; id: string }, 'seq'>
  meta: EntityTable<{ key: string; value: string }, 'key'>
}

db.version(1).stores({
  profiles: 'id',
  books: 'id',
  readings: 'id, book_id',
  reading_logs: 'id, reading_id, logged_on',
  outbox: '++seq, table, id',
  meta: 'key',
})

/** Única porta de escrita da UI: grava a linha e o outbox juntos, e dispara o sync. */
export async function save<T extends SyncedTable>(table: T, row: Omit<Rows[T], 'updated_at'>): Promise<Rows[T]> {
  const [saved] = await saveMany([[table, row] as Entry])
  return saved as Rows[T]
}

type Entry = { [T in SyncedTable]: [T, Omit<Rows[T], 'updated_at'>] }[SyncedTable]

/** Várias linhas numa transação só: ou entram todas ou nenhuma (ex.: livro + leitura). */
export async function saveMany(entries: Entry[]) {
  const updated_at = new Date().toISOString()
  const saved = entries.map(([table, row]) => [table, { ...row, updated_at }] as const)
  const tables = [...new Set(entries.map(([table]) => db.table(table)))]
  await db.transaction('rw', [...tables, db.outbox], async () => {
    for (const [table, row] of saved) {
      await db.table(table).put(row)
      await db.outbox.add({ table, id: row.id })
    }
  })
  void sync()
  return saved.map(([, row]) => row)
}

/** Apagar = soft delete, que também sincroniza. */
export async function remove(table: SyncedTable, id: string) {
  const row = await db.table(table).get(id)
  if (row) await save(table, { ...row, deleted_at: new Date().toISOString() })
}
