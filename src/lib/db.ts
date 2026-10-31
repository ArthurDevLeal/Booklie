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
  year_goal?: number | null // meta de livros do ano (desafio anual); linha antiga não tem
  reminder_only_unread?: boolean // lembrete só se ainda não leu no dia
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

/** Coleção criada por ela (terror, romance…): os livros na ordem em que entraram. */
export type Collection = Synced & {
  name: string
  book_ids: string[]
  created_at: string
}

/** Trecho guardado: digitado, foto recortada da página, ou os dois. */
export type Quote = Synced & {
  book_id: string
  text: string | null
  page: number | null
  photo_path: string | null
  created_at: string
}

/**
 * Foto tirada esperando envio. id = `${book_id}:${kind}` (capa/lombada: uma foto nova substitui a anterior)
 * ou `${quote_id}:quote` (a foto da citação, com quote_id).
 */
export type PendingUpload = { id: string; book_id: string; kind: 'cover' | 'spine' | 'quote'; quote_id?: string; blob: Blob; taken_at: number }

/** Conversa com a Amelie (IA): só neste aparelho, sem sync. Formato de mensagem do OpenRouter. */
export type ChatMessage = {
  id: string
  role: 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[]
  tool_call_id?: string // resposta a uma ação: confirmada ou não
  created_at: string
}

/** Abriu, fechou ou terminou um timer: fila local até subir para `app_events` (só insere, sem pull). */
export type AppEvent = { id: string; kind: 'open' | 'close' | 'timer'; minutes: number | null; occurred_at: string }

export type Rows = { profiles: Profile; books: Book; readings: Reading; reading_logs: ReadingLog; collections: Collection; quotes: Quote }
export type SyncedTable = keyof Rows
// ordem das foreign keys: o push respeita essa sequência
export const SYNCED_TABLES: SyncedTable[] = ['profiles', 'books', 'readings', 'reading_logs', 'collections', 'quotes']

export const db = new Dexie('booklie') as Dexie & {
  profiles: EntityTable<Profile, 'id'>
  books: EntityTable<Book, 'id'>
  readings: EntityTable<Reading, 'id'>
  reading_logs: EntityTable<ReadingLog, 'id'>
  collections: EntityTable<Collection, 'id'>
  quotes: EntityTable<Quote, 'id'>
  outbox: EntityTable<{ seq: number; table: SyncedTable; id: string }, 'seq'>
  pending_uploads: EntityTable<PendingUpload, 'id'>
  meta: EntityTable<{ key: string; value: string }, 'key'>
  chat_messages: EntityTable<ChatMessage, 'id'>
  app_events: EntityTable<AppEvent, 'id'>
}

db.version(1).stores({
  profiles: 'id',
  books: 'id',
  readings: 'id, book_id',
  reading_logs: 'id, reading_id, logged_on',
  outbox: '++seq, table, id',
  meta: 'key',
})
// v1.1: fotos esperando o sync (funciona offline)
db.version(2).stores({ pending_uploads: 'id' })
// coleções
db.version(3).stores({ collections: 'id' })
// citações
db.version(4).stores({ quotes: 'id, book_id' })
// chat com a Amelie (local, fora do sync)
db.version(5).stores({ chat_messages: 'id, created_at' })
// atividade no app esperando o sync (a lojinha do Arthur mostra)
db.version(6).stores({ app_events: 'id' })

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

// ===== ações de leitura (PRD §4.4) =====

const nowIso = () => new Date().toISOString()

export const abandonReading = (r: Reading) => save('readings', { ...r, status: 'abandoned' })

/** Começar um livro do Quero ler: vira Lendo a partir de hoje, com prazo opcional (null = sem meta diária). */
export const startReading = (r: Reading, today: string, target: string | null) =>
  save('readings', { ...r, status: 'reading', started_on: today, target_end_on: target, finished_on: null })

/** Retomar: continua da mesma página (os registros são da mesma leitura). */
export const resumeReading = (r: Reading) => save('readings', { ...r, status: 'reading' })

/** Registro de leitura de hoje (Registrar e chat). pages negativo = correção. */
export const addLog = (reading: Reading, pages: number, today: string) =>
  save('reading_logs', {
    id: crypto.randomUUID(),
    user_id: reading.user_id,
    reading_id: reading.id,
    logged_on: today,
    pages,
    created_at: nowIso(),
    deleted_at: null,
  })

const rereading = new Set<string>()

/** Reler: nova leitura com o número seguinte; a anterior fica no histórico. Dois toques seguidos criam uma só. */
export async function rereadBook(previous: Reading, today: string) {
  if (rereading.has(previous.book_id)) return
  rereading.add(previous.book_id)
  try {
    const newer = await db.readings
      .where('book_id')
      .equals(previous.book_id)
      .filter((r) => !r.deleted_at && r.reading_number > previous.reading_number)
      .count()
    if (newer) return
    await save('readings', {
      id: crypto.randomUUID(),
      user_id: previous.user_id,
      book_id: previous.book_id,
      reading_number: previous.reading_number + 1,
      status: 'reading',
      started_on: today,
      target_end_on: null,
      finished_on: null,
      rating: null,
      review: null,
      created_at: nowIso(),
      deleted_at: null,
    })
  } finally {
    rereading.delete(previous.book_id)
  }
}

/** Excluir o livro apaga junto as leituras e os registros (soft delete, numa transação só). */
export async function deleteBook(bookId: string) {
  const deleted_at = nowIso()
  const [book, readings] = await Promise.all([db.books.get(bookId), db.readings.where('book_id').equals(bookId).toArray()])
  if (!book) return
  const logs = await db.reading_logs.where('reading_id').anyOf(readings.map((r) => r.id)).toArray()
  await saveMany([
    ['books', { ...book, deleted_at }],
    // só o que ainda está ativo: o que já foi apagado não volta para a fila
    ...readings.filter((r) => !r.deleted_at).map((r) => ['readings', { ...r, deleted_at }] as Entry),
    ...logs.filter((l) => !l.deleted_at).map((l) => ['reading_logs', { ...l, deleted_at }] as Entry),
  ])
}

// ===== atividade no app (fila própria, sem outbox) =====

/** Registra um evento; sobe no próximo sync. Ao fechar não chama o sync: a rede some junto com o app. */
export async function track(kind: AppEvent['kind'], minutes: number | null = null) {
  await db.app_events.add({ id: crypto.randomUUID(), kind, minutes, occurred_at: nowIso() })
  if (kind !== 'close') void sync()
}

// ===== chat com a Amelie (local, sem outbox) =====

/** Grava mensagens do chat na ordem: o created_at ganha +1 ms por linha para não empatar. */
export async function addChatMessages(rows: Omit<ChatMessage, 'id' | 'created_at'>[]) {
  const now = Date.now()
  await db.chat_messages.bulkAdd(rows.map((row, i) => ({ ...row, id: crypto.randomUUID(), created_at: new Date(now + i).toISOString() })))
}

export const clearChat = () => db.chat_messages.clear()
