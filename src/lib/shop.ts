import type { Activity } from './activity'
import { db } from './db'
import { BUCKET } from './photos'
import { formatPoints } from './points'
import { supabase } from './supabase'

/*
 * Lojinha (PRD §4.8, migration 0006). Exceção à regra offline-first (CLAUDE.md, DATA_MODEL §8): a loja é de duas contas e o
 * saldo é conferido no servidor no resgate, então lê e escreve direto no Supabase, só com internet. Nada aqui passa
 * pelo Dexie, exceto o último `shop_me`, guardado para o Hoje mostrar o botão e o saldo mesmo offline.
 */

export type Category = 'book' | 'highlighter' | 'sweet' | 'gift'
export const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'book', label: 'Livros' },
  { value: 'highlighter', label: 'Marca-textos' },
  { value: 'sweet', label: 'Doces' },
  { value: 'gift', label: 'Presentes' },
]

export type Shop = {
  id: string
  manager_id: string
  customer_id: string
  started_on: string
  credit_limit: number
  /** fechada para manutenção pelo Arthur (migration 0013) */
  locked?: boolean
  created_at: string
  role: 'manager' | 'customer'
  /** negativo = dívida */
  balance: number
  customer_name: string
}
export type ShopMe = { is_manager: boolean; shop: Shop | null; unread: number }

export type ShopItem = {
  id: string
  shop_id: string
  category: Category
  name: string
  price: number
  photo_path: string | null
  sold_out: boolean
  created_at?: string
  deleted_at: string | null
}

export type OrderStatus = 'pending' | 'delivered' | 'canceled' | 'refused'
export type ShopOrder = {
  id: string
  shop_id: string
  item_id: string
  item_name: string
  unit_price: number
  quantity: number
  total: number
  status: OrderStatus
  created_at: string
  closed_at: string | null
}

/** Lançamento do extrato: um dia de leitura, um bônus ou um resgate (negativo; cancelado e recusado não contam). */
export type StatementEntry = { day: string; kind: 'reading' | 'bonus' | 'order'; points: number; label: string | null; status: OrderStatus | null; at: string }

export type NoticeKind = 'milestone' | 'redeemed' | 'canceled' | 'delivered' | 'refused' | 'bonus' | 'reward'
export type ShopNotice = { id: string; kind: NoticeKind; data: Record<string, string | number>; created_at: string; read_at: string | null }

// códigos das exceções da migration 0006
const ERRORS: Record<string, string> = {
  over_limit: 'Passa do limite do cartão.',
  item_unavailable: 'Esse item saiu da loja ou esgotou.',
  order_closed: 'Esse pedido já foi fechado.',
  customer_not_found: 'Não achei uma conta com esse e-mail. Ela já entrou no BookLie?',
  already_active: 'A lojinha já está aberta.',
  not_manager: 'Só quem cuida da lojinha pode fazer isso.',
  not_customer: 'Essa lojinha não é sua.',
  shop_not_found: 'Lojinha não encontrada.',
  invalid_input: 'Confira os valores e tente de novo.',
  shop_locked: 'A lojinha está fechada para manutenção.',
}

export class ShopError extends Error {}

function fail(error: { message: string }): never {
  // sem rede, o supabase-js devolve o TypeError do fetch como mensagem
  const fallback = navigator.onLine ? 'Não consegui falar com a lojinha. Tente de novo.' : 'Sem internet. A lojinha precisa de conexão.'
  throw new ShopError(ERRORS[error.message] ?? fallback)
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) fail(error)
  return data as T
}

async function rows<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query
  if (error) fail(error)
  return (data ?? []) as T[]
}

// ===== leitura =====

/** Quem eu sou na lojinha. Guarda a resposta para o Hoje (useShopMe). */
export async function loadMe(): Promise<ShopMe> {
  const me = await call<ShopMe>('shop_me')
  await db.meta.put({ key: 'shop', value: JSON.stringify(me) })
  return me
}

export type ShopData = { me: ShopMe; items: ShopItem[]; orders: ShopOrder[] }

/** Tudo da tela da loja de uma vez. Guarda a resposta: a loja abre na hora com ela e atualiza por baixo. */
export async function loadShop(): Promise<ShopData> {
  const data = await fetchShop()
  await db.meta.put({ key: 'shop:data', value: JSON.stringify(data) })
  return data
}

async function fetchShop(): Promise<ShopData> {
  const me = await loadMe()
  if (!me.shop) return { me, items: [], orders: [] }
  const [items, orders] = await Promise.all([
    rows<ShopItem>(supabase.from('shop_items').select('*').eq('shop_id', me.shop.id).is('deleted_at', null).order('price')),
    // shortcut: só os 100 pedidos mais recentes; paginar se um dia passar disso
    rows<ShopOrder>(supabase.from('shop_orders').select('*').eq('shop_id', me.shop.id).order('created_at', { ascending: false }).limit(100)),
  ])
  return { me, items, orders }
}

export const loadStatement = (shopId: string) => call<StatementEntry[]>('shop_statement', { p_shop: shopId })

/** Atividade dela nos últimos `days` dias (só o Arthur). */
export const loadActivity = (shopId: string, days = 30) =>
  call<Activity[]>('shop_activity', { p_shop: shopId, p_since: new Date(Date.now() - days * 86_400_000).toISOString() })

export const loadNotices = () =>
  rows<ShopNotice>(supabase.from('shop_notifications').select('id, kind, data, created_at, read_at').order('created_at', { ascending: false }).limit(50))

export async function markNoticesRead() {
  const { error } = await supabase.from('shop_notifications').update({ read_at: new Date().toISOString() }).is('read_at', null)
  if (error) fail(error)
}

// ===== ações dela =====

/** `orderId` nasce quando ela abre o item: tocar de novo depois de uma queda de rede não cobra duas vezes. */
export const redeem = (orderId: string, itemId: string, quantity: number) => call<ShopOrder>('shop_redeem', { p_order: orderId, p_item: itemId, p_quantity: quantity })
export const cancelOrder = (orderId: string) => call<void>('shop_cancel_order', { p_order: orderId })

// ===== ações do Arthur =====

export const activateShop = (customerEmail: string) => call<string>('shop_activate', { p_customer_email: customerEmail })
export const setLocked = (shopId: string, locked: boolean) => call<void>('shop_set_locked', { p_shop: shopId, p_locked: locked })
export const setLimit = (shopId: string, limit: number) => call<void>('shop_set_limit', { p_shop: shopId, p_limit: limit })
export const giveBonus = (shopId: string, points: number, reason: string) => call<void>('shop_give_bonus', { p_shop: shopId, p_points: points, p_reason: reason })
/** Recompensa de selo/desafio: o servidor dá o valor e paga uma vez só. Devolve o que ganhou agora (0 = já tinha ou sem loja). */
export const claimReward = (key: string, reason: string) => call<number>('shop_claim_reward', { p_key: key, p_reason: reason })
export const closeOrder = (orderId: string, status: 'delivered' | 'refused') => call<void>('shop_close_order', { p_order: orderId, p_status: status })

/** Cria ou edita um item; com `photo` (já reduzida), sobe a foto antes e troca a antiga. Apagar = `deleted_at`. */
export async function saveItem(item: ShopItem, photo?: Blob) {
  let photo_path = item.photo_path
  if (photo) {
    const { data } = await supabase.auth.getSession()
    // na pasta do Arthur no mesmo bucket das capas (público, escrita só na própria pasta)
    photo_path = `${data.session?.user.id}/shop/${item.id}-${Date.now()}.jpg`
    const { error } = await supabase.storage.from(BUCKET).upload(photo_path, photo, { contentType: 'image/jpeg' })
    if (error) fail(error)
  }
  const { created_at: _, ...row } = item
  const { error } = await supabase.from('shop_items').upsert({ ...row, photo_path })
  if (error) fail(error)
  if (photo && item.photo_path) void supabase.storage.from(BUCKET).remove([item.photo_path]) // a antiga sobra se falhar; inofensivo
}

/** Saldo da lojinha em uma frase; undefined = sem loja (a entrada some). */
export function shopDetail(me?: ShopMe) {
  if (!me || (!me.shop && !me.is_manager)) return undefined
  const shop = me.shop
  return !shop
    ? 'Abrir a lojinha'
    : shop.role === 'manager'
      ? shop.balance < 0
        ? `${shop.customer_name} está devendo ${formatPoints(-shop.balance)}`
        : `${shop.customer_name} tem ${formatPoints(shop.balance)} biscoitinhos`
      : shop.balance < 0
        ? `Devendo ${formatPoints(-shop.balance)} biscoitinhos`
        : `${formatPoints(shop.balance)} biscoitinhos`
}
