import { Camera, ChevronRight, Gift, Lock, LockOpen, Plus, ReceiptText, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { QuickAdd } from '../components/QuickAdd'
import * as Form from '../components/Form'
import { Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { GoalCard, ItemPhoto, ListCard, OrderRow, Price, RecentMoves, SectionTitle, ShopDrawer, ShopHero, StatementSheet } from '../components/ShopParts'
import { formatPoints as points } from '../lib/points'
import { formatDay } from '../lib/day'
import { shrink } from '../lib/photos'
import { activateShop, CATEGORIES, closeOrder, giveBonus, saveItem, setLimit, setLocked, type Category, type Shop, type ShopItem, type ShopOrder } from '../lib/shop'
import { usePanel } from '../lib/usePanel'

/** Gestão da lojinha (só a conta do Arthur, SCREENS §10.2): o cartão dela, pedidos, vitrine, bônus e limite. */
export function ShopAdmin({ shop, items, orders, reload, error }: { shop: Shop; items: ShopItem[]; orders: ShopOrder[]; reload: () => void; error?: string }) {
  // painéis `extrato`, `bonus`, `limite` e `vitrine` (com `item={id}` para editar; sem, cria)
  const panel = usePanel()
  const editing = panel.panel === 'vitrine' ? (items.find((i) => i.id === panel.param('item')) ?? null) : undefined
  const pending = orders.filter((o) => o.status === 'pending')
  const closed = orders.filter((o) => o.status !== 'pending')
  const done = () => {
    panel.close()
    reload()
  }

  async function close(order: ShopOrder, status: 'delivered' | 'refused') {
    if (status === 'refused' && !confirm(`Recusar o pedido de ${order.item_name}? Os ${points(order.total)} biscoitinhos voltam pra ela.`)) return
    try {
      await closeOrder(order.id, status)
    } catch (e) {
      alert((e as Error).message)
    }
    reload()
  }

  async function toggleLock() {
    try {
      await setLocked(shop.id, !shop.locked)
    } catch (e) {
      alert((e as Error).message)
    }
    reload()
  }

  return (
    <main>
      <ShopHero
        title={`Cartão de ${shop.customer_name}`}
        balance={shop.balance}
        limit={shop.credit_limit}
        owner={shop.customer_name}
        label={`Saldo de ${shop.customer_name}`}
        actions={[
          { label: 'Bônus', icon: Gift, onClick: () => panel.open('bonus') },
          { label: 'Novo item', icon: Plus, onClick: () => panel.open('vitrine') },
          { label: 'Limite', icon: SlidersHorizontal, onClick: () => panel.open('limite') },
          { label: 'Extrato', icon: ReceiptText, onClick: () => panel.open('extrato') },
          shop.locked ? { label: 'Liberar', icon: LockOpen, onClick: () => void toggleLock() } : { label: 'Bloquear', icon: Lock, onClick: () => void toggleLock() },
        ]}
      />

      <ShopDrawer>
        {error && (
          <p role="alert" className="text-sm text-amber-ink">
            {error}
          </p>
        )}
        {shop.locked && (
          <p role="status" className="rounded-[18px] bg-amber-soft px-4 py-3 text-[15px] font-semibold text-amber-ink">
            A loja de {shop.customer_name} está bloqueada: ela vê as faixas de "fechado para manutenção" e não consegue resgatar.
          </p>
        )}
        <GoalCard balance={shop.balance} limit={shop.credit_limit} who="você" />

        <section aria-label="Pedidos para entregar">
          <SectionTitle title="Para entregar" aside={pending.length ? `${pending.length} ${pending.length === 1 ? 'pedido' : 'pedidos'}` : undefined} />
          <ListCard empty="Nenhum pedido esperando. Tudo entregue!">
            {pending.map((o) => (
              <OrderRow
                key={o.id}
                order={o}
                action={
                  <div className="flex gap-2 pl-[52px]">
                    <Button variant="compact" className="flex-1" onClick={() => void close(o, 'delivered')}>
                      Entreguei
                    </Button>
                    <Button variant="text" className="h-11 flex-1" onClick={() => void close(o, 'refused')}>
                      Recusar
                    </Button>
                  </div>
                }
              />
            ))}
          </ListCard>
        </section>

        <section aria-label="Vitrine">
          <SectionTitle title="Vitrine" aside={`desde ${formatDay(shop.started_on)}`} />
          <ListCard empty='A vitrine está vazia. Toque em "Novo item" para colocar o primeiro mimo.'>
            {items.map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => panel.open('vitrine', { params: { item: i.id } })} className="flex w-full items-center gap-3 py-3 text-left">
                  <ItemPhoto item={i} className="w-14 shrink-0 rounded-[14px]" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-base font-semibold">{i.name}</span>
                    <span className="text-[13px] text-ink-2">
                      {CATEGORIES.find((c) => c.value === i.category)?.label}
                      {i.sold_out && ', esgotado'}
                    </span>
                  </span>
                  <Price value={i.price} />
                  <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-2" />
                </button>
              </li>
            ))}
          </ListCard>
        </section>

        <RecentMoves key={shop.balance} shopId={shop.id} onAll={() => panel.open('extrato')} />

        {closed.length > 0 && (
          <section aria-label="Pedidos fechados">
            <SectionTitle title="Pedidos fechados" />
            <ListCard empty="">
              {closed.map((o) => (
                <OrderRow key={o.id} order={o} />
              ))}
            </ListCard>
          </section>
        )}
      </ShopDrawer>

      <StatementSheet shopId={shop.id} open={panel.panel === 'extrato'} onClose={panel.close} />
      <Sheet open={panel.panel === 'bonus'} onClose={panel.close} title="Dar bônus" subtitle={`Biscoitinhos extras para ${shop.customer_name}`}>
        <BonusForm shopId={shop.id} onDone={done} />
      </Sheet>
      <Sheet open={panel.panel === 'limite'} onClose={panel.close} title="Limite do cartão" subtitle="Quanto ela pode ficar devendo">
        <LimitForm shop={shop} onDone={done} />
      </Sheet>
      <Sheet open={editing !== undefined} onClose={panel.close} title={editing ? 'Editar item' : 'Novo item'}>
        <ItemForm key={editing?.id ?? 'novo'} shopId={shop.id} item={editing ?? null} onDone={done} />
      </Sheet>
    </main>
  )
}

/** Envio de formulário com "salvando" e a mensagem de erro do servidor. */
export function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }
  return { busy, error, submit }
}

const digits = (value: string) => value.replace(/\D/g, '').slice(0, 6)

export function ErrorLine({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="text-[15px] text-rose-ink">
      {message}
    </p>
  ) : null
}

function BonusForm({ shopId, onDone }: { shopId: string; onDone: () => void }) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const value = Number(amount)
  const { busy, error, submit } = useSubmit(async () => {
    await giveBonus(shopId, value, reason.trim())
    onDone()
  })
  return (
    <form onSubmit={submit} className="flex flex-col gap-[18px]">
      <Form.Group className="bg-bg">
        <Form.Row label="Biscoitinhos">
          <Form.Input value={amount} onChange={(e) => setAmount(digits(e.target.value))} inputMode="numeric" className="text-right" placeholder="50" />
        </Form.Row>
        <Form.Row label="Motivo">
          <Form.Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} className="text-right" placeholder="Ex.: terminou um livro difícil" />
        </Form.Row>
      </Form.Group>
      <QuickAdd label="Somar biscoitinhos" steps={[10, 25, 50, 100]} onAdd={(n) => setAmount((v) => digits(String((Number(v) || 0) + n)))} />
      <p className="text-sm text-ink-2">Ela vê o motivo no extrato e recebe um aviso.</p>
      <ErrorLine message={error} />
      <Button type="submit" disabled={!value || !reason.trim() || busy}>
        {value ? `Dar ${points(value)} biscoitinhos` : 'Dar bônus'}
      </Button>
    </form>
  )
}

function LimitForm({ shop, onDone }: { shop: Shop; onDone: () => void }) {
  const [limit, setValue] = useState(String(shop.credit_limit))
  const { busy, error, submit } = useSubmit(async () => {
    await setLimit(shop.id, Number(limit))
    onDone()
  })
  return (
    <form onSubmit={submit} className="flex flex-col gap-[18px]">
      <Form.Group className="bg-bg">
        <Form.Row label="Limite">
          <Form.Input value={limit} onChange={(e) => setValue(digits(e.target.value))} inputMode="numeric" className="text-right" />
        </Form.Row>
      </Form.Group>
      <QuickAdd label="Mudar o limite" steps={[-100, 100, 200, 500]} onAdd={(n) => setValue((v) => String(Math.max(0, (Number(v) || 0) + n)))} />
      <p className="text-sm text-ink-2">Com limite 0 ela só gasta o que já tem. Baixar o limite não apaga uma dívida, só impede novos resgates.</p>
      <ErrorLine message={error} />
      <Button type="submit" disabled={limit === '' || busy}>
        Salvar limite
      </Button>
    </form>
  )
}

function ItemForm({ shopId, item, onDone }: { shopId: string; item: ShopItem | null; onDone: () => void }) {
  const [name, setName] = useState(item?.name ?? '')
  const [category, setCategory] = useState<Category>(item?.category ?? 'book')
  const [price, setPrice] = useState(item ? String(item.price) : '')
  const [soldOut, setSoldOut] = useState(item?.sold_out ?? false)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string }>()
  // o id nasce aqui para a foto nova já subir com o nome certo
  const [id] = useState(() => item?.id ?? crypto.randomUUID())
  const row = (): ShopItem => ({ id, shop_id: shopId, category, name: name.trim(), price: Number(price), photo_path: item?.photo_path ?? null, sold_out: soldOut, deleted_at: null })

  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo])

  const { busy, error, submit } = useSubmit(async () => {
    await saveItem(row(), photo?.blob)
    onDone()
  })

  async function remove() {
    if (!item || !confirm(`Tirar ${item.name} da vitrine? Os pedidos já feitos continuam.`)) return
    await saveItem({ ...item, deleted_at: new Date().toISOString() }).then(onDone, (e: Error) => alert(e.message))
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-[18px]">
      <div className="flex items-center gap-4">
        {photo ? (
          <img src={photo.url} alt="" className="aspect-square w-24 rounded-[16px] object-cover" />
        ) : (
          <ItemPhoto item={{ category, photo_path: item?.photo_path ?? null }} className="w-24 shrink-0" />
        )}
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-bg px-4 text-[15px] font-semibold text-ink-body has-focus-visible:outline-2 has-focus-visible:outline-rose-ink">
          <Camera size={18} aria-hidden />
          {photo || item?.photo_path ? 'Trocar foto' : 'Escolher foto'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                const blob = await shrink(file)
                setPhoto({ blob, url: URL.createObjectURL(blob) })
              } catch {
                alert('Não consegui usar essa foto. Tente outra.')
              }
            }}
          />
        </label>
      </div>

      <Form.Group className="bg-bg">
        <Form.Row label="Nome">
          <Form.Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="text-right" placeholder="Ex.: caixa de bombom" />
        </Form.Row>
        <Form.Row label="Seção">
          <Form.Select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Form.Select>
        </Form.Row>
        <Form.Row label="Preço">
          <Form.Input value={price} onChange={(e) => setPrice(digits(e.target.value))} inputMode="numeric" className="text-right" placeholder="biscoitinhos" />
        </Form.Row>
        <Form.Row label="Esgotado">
          <Form.Switch checked={soldOut} onChange={setSoldOut} />
        </Form.Row>
      </Form.Group>

      <QuickAdd label="Somar ao preço" steps={[10, 25, 50, 100]} onAdd={(n) => setPrice((v) => digits(String((Number(v) || 0) + n)))} />
      <ErrorLine message={error} />
      <Button type="submit" disabled={!name.trim() || !Number(price) || busy}>
        {busy ? 'Salvando…' : 'Salvar item'}
      </Button>
      {item && (
        <Button variant="text" onClick={() => void remove()} className="-mt-2">
          Tirar da vitrine
        </Button>
      )}
    </form>
  )
}

/** Primeira vez do Arthur: abre a loja para a conta dela pelo e-mail do Google. */
export function ShopActivate({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const { busy, error, submit } = useSubmit(async () => {
    await activateShop(email.trim())
    onDone()
  })
  return (
    <Screen title="Abrir a lojinha" back>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-[18px]">
        <p className="text-[15px] text-ink-body">Digite o e-mail do Google que ela usa no BookLie. Os biscoitinhos começam a contar hoje, e o limite começa em 800.</p>
        <Form.Group>
          <Form.Row label="E-mail">
            <Form.Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" autoCapitalize="off" data-autofocus className="text-right" />
          </Form.Row>
        </Form.Group>
        <ErrorLine message={error} />
        <Button type="submit" disabled={!email.includes('@') || busy}>
          {busy ? 'Abrindo…' : 'Abrir lojinha'}
        </Button>
      </form>
    </Screen>
  )
}
