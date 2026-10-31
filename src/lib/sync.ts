import { db, SYNCED_TABLES, track, type SyncedTable } from './db'
import { uploadPhotos } from './photos'
import { unsubscribePush } from './push'
import { supabase } from './supabase'

const PAGE = 1000 // limite padrão de linhas do PostgREST
// Colunas que o app nunca envia: o servidor é o dono delas.
const SERVER_ONLY = ['synced_at', 'last_reminder_on']

/** Last-write-wins: a linha remota só entra se for tão ou mais nova que a local. */
export function shouldApply(local: { updated_at: string } | undefined, remote: { updated_at: string }) {
  // Date.parse: o Postgres devolve "+00:00" e microssegundos, o app grava "Z" e milissegundos
  return !local || Date.parse(remote.updated_at) >= Date.parse(local.updated_at)
}

let running = false
let again = false

export async function sync(): Promise<void> {
  if (running) {
    again = true // escrita durante um sync: roda de novo no fim
    return
  }
  running = true // antes do primeiro await, senão duas chamadas passam juntas
  try {
    if (!navigator.onLine) return
    const { data } = await supabase.auth.getSession()
    if (!data.session) return
    // separados: uma linha que o servidor sempre recusa não pode impedir de receber as outras
    // shortcut: sem chip de erro ("Não consegui sincronizar") até a Fase 4
    await uploadPhotos().catch((error) => console.warn('foto não subiu, tenta de novo depois', error))
    await push().catch((error) => console.warn('push falhou, tenta de novo depois', error))
    await pushEvents().catch((error) => console.warn('atividade não subiu, tenta de novo depois', error))
    await pull().catch((error) => console.warn('pull falhou, tenta de novo depois', error))
  } finally {
    running = false
  }
  if (again) {
    again = false
    await sync()
  }
}

async function push() {
  for (const table of SYNCED_TABLES) {
    const entries = await db.outbox.where('table').equals(table).toArray()
    if (!entries.length) continue
    const rows = (await db.table(table).bulkGet([...new Set(entries.map((e) => e.id))]))
      .filter(Boolean)
      .map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => !SERVER_ONLY.includes(k))))
    // coluna ausente usa o default do banco em vez de virar null
    const { error } = await supabase.from(table).upsert(rows, { defaultToNull: false })
    // para aqui: as próximas tabelas dependem desta (foreign keys)
    if (error) throw error
    // só as entradas enviadas; uma edição feita durante o upsert continua na fila
    await db.outbox.bulkDelete(entries.map((e) => e.seq))
  }
}

async function pushEvents() {
  const events = await db.app_events.toArray()
  if (!events.length) return
  // id já enviado (queda de rede depois do insert) é ignorado: reenviar é inofensivo
  const { error } = await supabase.from('app_events').upsert(events, { ignoreDuplicates: true })
  if (error) throw error
  await db.app_events.bulkDelete(events.map((e) => e.id))
}

async function pull() {
  for (const table of SYNCED_TABLES) await pullTable(table)
}

async function pullTable(table: SyncedTable) {
  const key = `cursor:${table}`
  const cursor = (await db.meta.get(key))?.value
  // 60 s de folga para transações que fecharam fora de ordem; reaplicar é inofensivo
  const since = cursor ? new Date(Date.parse(cursor) - 60_000).toISOString() : '1970-01-01T00:00:00Z'
  let newest = cursor

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .gt('synced_at', since)
      .order('synced_at')
      .order('id') // desempate: um upsert em lote grava o mesmo synced_at
      .range(from, from + PAGE - 1)
    if (error) throw error

    await db.transaction('rw', db.table(table), async () => {
      for (const remote of data) {
        if (shouldApply(await db.table(table).get(remote.id), remote)) await db.table(table).put(remote)
      }
    })
    if (data.length) newest = data[data.length - 1].synced_at
    if (data.length < PAGE) break
  }
  if (newest) await db.meta.put({ key, value: newest })
}

/** Sincroniza ao voltar a internet e ao voltar para o app (ao abrir/logar: App.tsx). Abrir e fechar viram atividade. */
export function startAutoSync() {
  addEventListener('online', () => void sync())
  if (document.visibilityState === 'visible') void track('open')
  document.addEventListener('visibilitychange', () => {
    void track(document.visibilityState === 'visible' ? 'open' : 'close') // o open já chama o sync
  })
}

/** Dono das linhas novas. Vem do perfil local (profiles.id = user_id): offline, a sessão pode estar expirada. */
export async function currentUserId() {
  const profile = await db.profiles.toCollection().first()
  if (profile) return profile.id
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('sem sessão')
  return data.session.user.id
}

/** Apaga os dados locais antes de sair, para a próxima conta não ver nada da anterior. */
export async function signOut() {
  if ((await db.outbox.count()) > 0 && !confirm('Há mudanças não enviadas. Sair mesmo assim?')) return
  await unsubscribePush().catch(() => {}) // sem rede ou sem permissão: sai mesmo assim
  // local: sem rede, nunca falha; assim o app não fica logado com o banco local já apagado
  await supabase.auth.signOut({ scope: 'local' })
  await db.delete()
}
