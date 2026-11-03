import { useLiveQuery } from 'dexie-react-hooks'
import { LayoutGrid, Minus, Plus, ReceiptText, ShoppingBag } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { EmptyState } from '../components/Amelie'
import { KindleGoal } from '../components/KindleGoal'
import { Button } from '../components/Button'
import { Celebration } from '../components/Celebration'
import { Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { ClosedTape, GoalCard, ItemPhoto, ListCard, OrderRow, Price, RecentMoves, RemoteError, SectionTitle, ShopDrawer, ShopHero, StatementSheet } from '../components/ShopParts'
import { formatDay } from '../lib/day'
import { db } from '../lib/db'
import { pickMessage } from '../lib/messages'
import { canAfford, formatPoints as points } from '../lib/points'
import { CATEGORIES, cancelOrder, loadShop, redeem, type Category, type ShopData, type Shop as ShopRow, type ShopItem, type ShopOrder } from '../lib/shop'
import { usePanel } from '../lib/usePanel'
import { useRemote } from '../lib/useShop'
import { ShopActivate, ShopAdmin } from './ShopAdmin'

/** Lojinha (`/loja`, SCREENS §10). A dela é a vitrine; a do Arthur, a gestão. Só funciona com internet. */
export default function Shop() {
  const remote = useRemote(loadShop)
  // a última loja guardada aparece na hora; a resposta nova troca quando chega
  const cached = useLiveQuery(() => db.meta.get('shop:data'), [])
  const data: ShopData | undefined = remote.data ?? (cached ? JSON.parse(cached.value) : undefined)
  const { error, reload } = remote

  if (!data) {
    return <Screen title="Lojinha" back>{error ? <RemoteError message={error} onRetry={reload} /> : null}</Screen>
  }
  const { me, items, orders } = data
  if (!me.shop) {
    if (me.is_manager) return <ShopActivate onDone={reload} />
    return (
      <Screen title="Lojinha" back>
        <EmptyState message="A lojinha ainda não abriu. A Amelie avisa quando abrir 🐾" />
      </Screen>
    )
  }
  if (me.shop.role === 'manager') return <ShopAdmin shop={me.shop} items={items} orders={orders} reload={reload} error={error} />
  return <Storefront shop={me.shop} items={items} orders={orders} reload={reload} error={error} />
}

type Props = { shop: ShopRow; items: ShopItem[]; orders: ShopOrder[]; reload: () => void; error?: string }

/** Rola até uma seção da gaveta (as ações do topo levam à vitrine e aos pedidos). */
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

function Storefront({ shop, items, orders, reload, error }: Props) {
  // painéis `extrato` e `item` com `item={id}`
  const panel = usePanel()
  const nickname = useLiveQuery(() => db.profiles.toCollection().first(), [])?.nickname ?? 'Poquela'
  const [cheer, setCheer] = useState<string | null>(null)
  const endCheer = useCallback(() => setCheer(null), [])
  const [filter, setFilter] = useState<Category | 'all'>('all')
  const item = panel.panel === 'item' ? items.find((i) => i.id === panel.param('item')) : undefined
  const sections = CATEGORIES.filter((c) => items.some((i) => i.category === c.value))
  const shown = filter === 'all' ? items : items.filter((i) => i.category === filter)
  const pending = orders.filter((o) => o.status === 'pending').length

  async function cancel(order: ShopOrder) {
    if (!confirm(`Cancelar o pedido de ${order.item_name}? Os ${points(order.total)} biscoitinhos voltam pro cartão.`)) return
    try {
      await cancelOrder(order.id)
    } catch (e) {
      alert((e as Error).message)
    }
    reload()
  }

  return (
    <main>
      <ShopHero
        title={`Oi, ${nickname}`}
        balance={shop.balance}
        limit={shop.credit_limit}
        owner={shop.customer_name}
        label="Seu saldo"
        actions={[
          { label: 'Extrato', icon: ReceiptText, onClick: () => panel.open('extrato') },
          { label: 'Vitrine', icon: LayoutGrid, onClick: () => scrollTo('vitrine') },
          { label: 'Pedidos', icon: ShoppingBag, onClick: () => scrollTo('pedidos'), badge: pending },
        ]}
      />

      <ShopDrawer>
        {error && (
          <p role="alert" className="text-sm text-amber-ink">
            {error}
          </p>
        )}
        <KindleGoal />
        <RecentMoves key={shop.balance} shopId={shop.id} onAll={() => panel.open('extrato')} />
        <GoalCard balance={shop.balance} limit={shop.credit_limit} who="ela" />

        <section id="vitrine" aria-label="Vitrine" className="scroll-mt-4">
          <SectionTitle title="Vitrine" aside={items.length ? `${items.length} ${items.length === 1 ? 'mimo' : 'mimos'}` : undefined} />
          {items.length ? (
            <>
              {sections.length > 1 && (
                <div role="group" aria-label="Filtrar a vitrine" className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5">
                  {[{ value: 'all' as const, label: 'Tudo' }, ...sections].map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      aria-pressed={filter === c.value}
                      onClick={() => setFilter(c.value)}
                      className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold ${filter === c.value ? 'bg-wine text-on-wine' : 'bg-surface-2 text-ink-body'}`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}
              <ul className="grid grid-cols-2 gap-3">
                {shown.map((i) => (
                  <li key={i.id}>
                    <ProductCard item={i} onOpen={() => panel.open('item', { params: { item: i.id } })} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState message="A vitrine ainda está vazia. Logo aparecem os primeiros mimos." className="pt-2" />
          )}
        </section>

        <section id="pedidos" aria-label="Meus pedidos" className="scroll-mt-4">
          <SectionTitle title="Meus pedidos" aside={`desde ${formatDay(shop.started_on)}`} />
          <ListCard empty="Nenhum pedido ainda. Escolha um mimo na vitrine.">
            {orders.map((o) => (
              <OrderRow
                key={o.id}
                order={o}
                action={
                  o.status === 'pending' && (
                    <button type="button" onClick={() => void cancel(o)} className="-mt-1 h-9 self-start pl-[52px] text-[15px] font-semibold text-accent">
                      Cancelar pedido
                    </button>
                  )
                }
              />
            ))}
          </ListCard>
        </section>
      </ShopDrawer>

      <StatementSheet shopId={shop.id} open={panel.panel === 'extrato'} onClose={panel.close} />
      <Sheet
        open={!!item}
        onClose={panel.close}
        title={item?.name ?? ''}
        subtitle={item && `${points(item.price)} biscoitinhos cada`}
        cover={item && <ItemPhoto item={item} className="w-14 shrink-0 rounded-[14px]" />}
      >
        {item && (
          <RedeemForm
            item={item}
            shop={shop}
            onDone={() => {
              panel.close()
              reload()
              setCheer(pickMessage('redeemed', { nome: nickname }))
            }}
          />
        )}
      </Sheet>
      {cheer && <Celebration message={cheer} onDone={endCheer} />}
      {shop.locked && <ClosedTape />}
    </main>
  )
}

function ProductCard({ item, onOpen }: { item: ShopItem; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={item.sold_out}
      aria-label={item.sold_out ? `${item.name}, esgotado` : `${item.name}, ${points(item.price)} biscoitinhos`}
      className="flex w-full flex-col gap-2.5 rounded-[22px] bg-surface p-2 pb-3 text-left transition-transform duration-150 active:scale-[0.97] disabled:opacity-55 motion-reduce:transition-none"
    >
      <div className="relative w-full">
        <ItemPhoto item={item} className="w-full" />
        {item.sold_out && <span className="absolute top-2 left-2 rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-ink-2">Esgotado</span>}
      </div>
      <span className="line-clamp-2 min-h-10 px-1.5 text-[15px] leading-tight font-semibold">{item.name}</span>
      <Price value={item.price} className="mx-1.5 self-start rounded-full bg-bg px-2.5 py-1 text-[15px]" />
    </button>
  )
}

/** Resgate (painel `item`), no jeito de "enviar dinheiro": o total enorme no meio e a quantidade embaixo. */
function RedeemForm({ item, shop, onDone }: { item: ShopItem; shop: ShopRow; onDone: () => void }) {
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // um id por quantidade, criado ao abrir: tocar de novo depois de uma queda de rede não cobra duas vezes
  const ids = useRef(new Map<number, string>())
  const total = item.price * quantity
  const after = shop.balance - total
  const ok = canAfford(shop.balance, shop.credit_limit, total)

  async function submit() {
    if (!ok || busy) return
    if (!ids.current.has(quantity)) ids.current.set(quantity, crypto.randomUUID())
    setBusy(true)
    setError('')
    try {
      await redeem(ids.current.get(quantity)!, item.id, quantity)
      onDone()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-2 pt-3 text-center">
        <p className="flex items-baseline gap-2">
          <span className="font-display text-[60px] leading-none font-bold tracking-[-1.5px] tabular-nums">{points(total)}</span>
          <span className="font-display text-lg font-semibold text-ink-2">biscoitinhos</span>
        </p>
        <p aria-live="polite" className={`text-sm font-semibold ${ok && after >= 0 ? 'text-ink-2' : 'text-amber-ink'}`}>
          {!ok
            ? `Passa do limite do cartão em ${points(-(after + shop.credit_limit))}.`
            : after < 0
              ? `Depois do resgate você fica devendo ${points(-after)}.`
              : `Depois do resgate sobram ${points(after)}.`}
        </p>
      </div>

      <div className="flex items-center justify-center gap-6">
        <button type="button" aria-label="Menos um" disabled={quantity <= 1} onClick={() => setQuantity((q) => q - 1)} className="flex size-12 items-center justify-center rounded-full bg-bg disabled:opacity-40">
          <Minus size={20} aria-hidden />
        </button>
        <p aria-live="polite" className="min-w-24 text-center text-[15px] text-ink-2">
          <span className="block font-display text-[28px] leading-tight font-bold text-ink tabular-nums">{quantity}</span>
          {quantity === 1 ? 'unidade' : 'unidades'}
        </p>
        <button type="button" aria-label="Mais um" disabled={quantity >= 99} onClick={() => setQuantity((q) => q + 1)} className="flex size-12 items-center justify-center rounded-full bg-bg disabled:opacity-40">
          <Plus size={20} aria-hidden />
        </button>
      </div>

      {error && (
        <p role="alert" className="text-center text-[15px] text-rose-ink">
          {error}
        </p>
      )}

      <Button onClick={() => void submit()} disabled={!ok || busy}>
        {busy ? 'Resgatando…' : `Resgatar por ${points(total)}`}
      </Button>
    </div>
  )
}
