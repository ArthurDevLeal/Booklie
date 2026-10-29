import { useLiveQuery } from 'dexie-react-hooks'
import { Minus, Plus, ReceiptText } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { EmptyState } from '../components/Amelie'
import { Button } from '../components/Button'
import { Celebration } from '../components/Celebration'
import { Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { ItemPhoto, OrderRow, Price, RemoteError, ShopCard, StatementSheet } from '../components/ShopParts'
import { formatDay } from '../lib/day'
import { db } from '../lib/db'
import { pickMessage } from '../lib/messages'
import { canAfford, card, formatPoints as points, nextMilestone } from '../lib/points'
import { CATEGORIES, cancelOrder, loadShop, redeem, type Shop as ShopRow, type ShopItem, type ShopOrder } from '../lib/shop'
import { usePanel } from '../lib/usePanel'
import { useRemote } from '../lib/useShop'
import { ShopActivate, ShopAdmin } from './ShopAdmin'

/** Lojinha (`/loja`, SCREENS §10). A dela é a vitrine; a do Arthur, a gestão. Só funciona com internet. */
export default function Shop() {
  const { data, error, reload } = useRemote(loadShop)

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

function Storefront({ shop, items, orders, reload, error }: Props) {
  // painéis `extrato` e `item` com `item={id}`
  const panel = usePanel()
  const nickname = useLiveQuery(() => db.profiles.toCollection().first(), [])?.nickname ?? 'Poquela'
  const [cheer, setCheer] = useState<string | null>(null)
  const endCheer = useCallback(() => setCheer(null), [])
  const item = panel.panel === 'item' ? items.find((i) => i.id === panel.param('item')) : undefined
  const { debt } = card(shop.balance, shop.credit_limit)
  const next = nextMilestone(shop.balance)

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
    <Screen title="Lojinha da Amelie" back>
      <div className="flex flex-col pb-[calc(env(safe-area-inset-bottom)+32px)]">
        <p className="text-[15px] text-ink-2">Contando desde {formatDay(shop.started_on)}</p>
        {error && <p role="alert" className="mt-2 text-sm text-amber-ink">{error}</p>}

        <div className="mt-5 flex flex-col gap-3">
          <ShopCard balance={shop.balance} limit={shop.credit_limit} owner={shop.customer_name} />
          <p className={`px-1 text-sm ${debt ? 'font-semibold text-amber-ink' : 'text-ink-2'}`}>
            {debt
              ? `Você está devendo ${points(debt)}. Cada página lida paga 1 biscoitinho da dívida.`
              : next
                ? `Faltam ${points(next - shop.balance)} biscoitinhos para chegar a ${points(next)}.`
                : 'Você passou de todos os marcos. A Amelie tá de queixo caído.'}
          </p>
          <Button variant="secondary" onClick={() => panel.open('extrato')}>
            <ReceiptText size={20} aria-hidden />
            Ver extrato
          </Button>
        </div>

        {items.length ? (
          CATEGORIES.map(({ value, label }) => {
            const list = items.filter((i) => i.category === value)
            if (!list.length) return null
            return (
              <section key={value} aria-label={label} className="mt-8">
                <h2 className="font-display text-[21px] font-bold">{label}</h2>
                <ul className="mt-3 grid grid-cols-2 gap-3">
                  {list.map((i) => (
                    <li key={i.id}>
                      <ProductCard item={i} onOpen={() => panel.open('item', { params: { item: i.id } })} />
                    </li>
                  ))}
                </ul>
              </section>
            )
          })
        ) : (
          <EmptyState message="A vitrine ainda está vazia. Logo aparecem os primeiros mimos." className="pt-8" />
        )}

        <section aria-label="Meus pedidos" className="mt-8">
          <h2 className="font-display text-[21px] font-bold">Meus pedidos</h2>
          {orders.length ? (
            <ul className="divide-y divide-separator">
              {orders.map((o) => (
                <OrderRow
                  key={o.id}
                  order={o}
                  action={
                    o.status === 'pending' && (
                      <button type="button" onClick={() => void cancel(o)} className="h-9 self-start text-[15px] font-semibold text-accent">
                        Cancelar pedido
                      </button>
                    )
                  }
                />
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[15px] text-ink-2">Nenhum pedido ainda. Escolha um mimo na vitrine.</p>
          )}
        </section>
      </div>

      <StatementSheet shopId={shop.id} open={panel.panel === 'extrato'} onClose={panel.close} />
      <Sheet open={!!item} onClose={panel.close} title={item?.name ?? ''} subtitle={item && `${points(item.price)} biscoitinhos cada`}>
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
    </Screen>
  )
}

function ProductCard({ item, onOpen }: { item: ShopItem; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={item.sold_out}
      aria-label={item.sold_out ? `${item.name}, esgotado` : `${item.name}, ${points(item.price)} biscoitinhos`}
      className="flex w-full flex-col gap-2 rounded-[20px] bg-surface p-2.5 text-left shadow-[0_1px_0_var(--separator)] disabled:opacity-60"
    >
      <div className="relative w-full">
        <ItemPhoto item={item} className="w-full" />
        {item.sold_out && <span className="absolute top-2 left-2 rounded-full bg-surface px-2 py-0.5 text-xs font-bold text-ink-2">Esgotado</span>}
      </div>
      <span className="line-clamp-2 min-h-10 px-1 text-[15px] leading-tight font-semibold">{item.name}</span>
      <Price value={item.price} className="px-1 pb-0.5 text-base" />
    </button>
  )
}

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
    <div className="flex flex-col gap-[18px]">
      <ItemPhoto item={item} className="mx-auto w-44" />

      <div className="flex items-center justify-between rounded-[20px] bg-bg p-2">
        <button type="button" aria-label="Menos um" disabled={quantity <= 1} onClick={() => setQuantity((q) => q - 1)} className="flex size-11 items-center justify-center rounded-full bg-surface disabled:opacity-40">
          <Minus size={20} aria-hidden />
        </button>
        <p aria-live="polite" className="font-display text-[28px] font-bold tabular-nums">
          {quantity}
          <span className="sr-only">{quantity === 1 ? ' unidade' : ' unidades'}</span>
        </p>
        <button type="button" aria-label="Mais um" disabled={quantity >= 99} onClick={() => setQuantity((q) => q + 1)} className="flex size-11 items-center justify-center rounded-full bg-surface disabled:opacity-40">
          <Plus size={20} aria-hidden />
        </button>
      </div>

      <div className="flex flex-col gap-1 rounded-[20px] bg-bg p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] text-ink-body">Total</span>
          <Price value={total} className="font-display text-[26px]" />
        </div>
        <p aria-live="polite" className={`text-sm font-semibold ${!ok ? 'text-amber-ink' : after < 0 ? 'text-amber-ink' : 'text-ink-2'}`}>
          {!ok
            ? `Passa do limite do cartão em ${points(-(after + shop.credit_limit))} biscoitinhos.`
            : after < 0
              ? `Depois do resgate você fica devendo ${points(-after)}.`
              : `Depois do resgate sobram ${points(after)} biscoitinhos.`}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-[15px] text-rose-ink">
          {error}
        </p>
      )}

      <Button onClick={() => void submit()} disabled={!ok || busy}>
        {busy ? 'Resgatando…' : `Resgatar por ${points(total)}`}
      </Button>
    </div>
  )
}
