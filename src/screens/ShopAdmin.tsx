import { Activity as ActivityIcon, BookOpen, Camera, ChevronRight, Gift, MessageCircleHeart, Plus, ReceiptText, Smartphone, SlidersHorizontal, Timer } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { QuickAdd } from '../components/QuickAdd'
import * as Form from '../components/Form'
import { Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { GoalCard, ItemPhoto, ListCard, OrderRow, Price, RecentMoves, RemoteError, SectionTitle, ShopDrawer, ShopHero, StatementSheet } from '../components/ShopParts'
import { byDay, duration, type Activity } from '../lib/activity'
import { sendNote } from '../lib/notes'
import { formatPoints as points } from '../lib/points'
import { formatDay } from '../lib/day'
import { shrink } from '../lib/photos'
import { activateShop, CATEGORIES, loadActivity, closeOrder, giveBonus, saveItem, setLimit, type Category, type Shop, type ShopItem, type ShopOrder } from '../lib/shop'
import { usePanel } from '../lib/usePanel'
import { useRemote } from '../lib/useShop'
import { useToday } from '../lib/useToday'

/** Gestão da lojinha (só a conta do Arthur, SCREENS §10.2): o cartão dela, pedidos, vitrine, bônus e limite. */
export function ShopAdmin({ shop, items, orders, reload, error }: { shop: Shop; items: ShopItem[]; orders: ShopOrder[]; reload: () => void; error?: string }) {
  // painéis `recado`, `extrato`, `atividade`, `bonus`, `limite` e `vitrine` (com `item={id}` para editar; sem, cria)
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

  return (
    <main>
      <ShopHero
        title={`Cartão de ${shop.customer_name}`}
        balance={shop.balance}
        limit={shop.credit_limit}
        owner={shop.customer_name}
        label={`Saldo de ${shop.customer_name}`}
        actions={[
          { label: 'Recado', icon: MessageCircleHeart, onClick: () => panel.open('recado') },
          { label: 'Bônus', icon: Gift, onClick: () => panel.open('bonus') },
          { label: 'Novo item', icon: Plus, onClick: () => panel.open('vitrine') },
          { label: 'Limite', icon: SlidersHorizontal, onClick: () => panel.open('limite') },
          { label: 'Extrato', icon: ReceiptText, onClick: () => panel.open('extrato') },
        ]}
      />

      <ShopDrawer>
        {error && (
          <p role="alert" className="text-sm text-amber-ink">
            {error}
          </p>
        )}
        <GoalCard balance={shop.balance} limit={shop.credit_limit} who="você" />

        <button type="button" onClick={() => panel.open('atividade')} className="flex w-full items-center gap-3 rounded-[22px] bg-surface p-4 text-left">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rose text-accent">
            <ActivityIcon size={18} aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-base font-semibold">Atividade de {shop.customer_name}</span>
            <span className="text-[13px] text-ink-2">Quando abriu o app, quanto leu e o timer</span>
          </span>
          <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-2" />
        </button>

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
      <Sheet open={panel.panel === 'atividade'} onClose={panel.close} title={`Atividade de ${shop.customer_name}`} subtitle="Últimos 30 dias">
        <ActivityLog shopId={shop.id} />
      </Sheet>
      <Sheet open={panel.panel === 'recado'} onClose={panel.close} title="Mandar recado" subtitle={`Aparece na hora se ${shop.customer_name} estiver com o app aberto`}>
        <NoteForm recipientId={shop.customer_id} onDone={panel.close} />
      </Sheet>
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

const clockOf = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Dia a dia: o resumo (visitas, tempo no app, timer, páginas) e a linha do tempo, do mais novo ao mais antigo. */
function ActivityLog({ shopId }: { shopId: string }) {
  const { data, error, reload } = useRemote(() => loadActivity(shopId))
  const today = useToday()
  if (!data) return error ? <RemoteError message={error} onRetry={reload} /> : <p className="py-8 text-center text-[15px] text-ink-2">Carregando…</p>
  const days = byDay(data)
  if (!days.length) return <p className="py-8 text-center text-[15px] text-ink-2">Nada nos últimos 30 dias. A atividade aparece quando ela abrir o app.</p>
  return (
    <div className="flex flex-col gap-6">
      {days.map((d) => {
        const summary = [
          d.visits.length && `${d.visits.length} ${d.visits.length === 1 ? 'visita' : 'visitas'}`,
          d.appMinutes && `${duration(d.appMinutes)} no app`,
          d.timerMinutes && `${duration(d.timerMinutes)} de timer`,
          d.pages && `${d.pages} ${Math.abs(d.pages) === 1 ? 'página' : 'páginas'}`,
        ].filter(Boolean)
        const timeline = [
          ...d.visits.map((v) => ({ at: v.start, Icon: Smartphone, text: v.end ? `No app das ${clockOf(v.start)} às ${clockOf(v.end)}` : `Abriu às ${clockOf(v.start)}`, detail: v.end ? duration(v.minutes) : 'sem fechar' })),
          ...d.rows.map((r: Activity) =>
            r.kind === 'timer'
              ? { at: r.at, Icon: Timer, text: `Timer de ${duration(r.minutes ?? 0)}`, detail: clockOf(r.at) }
              : { at: r.at, Icon: BookOpen, text: `${r.pages! > 0 ? '' : 'Corrigiu '}${r.pages} ${Math.abs(r.pages!) === 1 ? 'página' : 'páginas'} de ${r.title}`, detail: clockOf(r.at) },
          ),
        ].sort((a, b) => b.at.localeCompare(a.at))
        return (
          <section key={d.day} aria-label={d.day === today ? 'Hoje' : formatDay(d.day)}>
            <h3 className="font-display text-lg font-bold">{d.day === today ? 'Hoje' : formatDay(d.day)}</h3>
            <p className="mb-1 text-[13px] text-ink-2">{summary.join(' · ')}</p>
            <ul className="divide-y divide-separator">
              {timeline.map(({ at, Icon, text, detail }) => (
                <li key={`${at}-${text}`} className="flex items-center gap-3 py-2.5">
                  <Icon size={18} aria-hidden className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 truncate text-[15px]">{text}</span>
                  <span className="shrink-0 text-[13px] text-ink-2 tabular-nums">{detail}</span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/** Envio de formulário com "salvando" e a mensagem de erro do servidor. */
function useSubmit(action: () => Promise<void>) {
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

function ErrorLine({ message }: { message: string }) {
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

function NoteForm({ recipientId, onDone }: { recipientId: string; onDone: () => void }) {
  const [body, setBody] = useState('')
  const [photo, setPhoto] = useState<{ blob: Blob; url: string }>()
  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo])
  const { busy, error, submit } = useSubmit(async () => {
    await sendNote(recipientId, body, photo?.blob)
    onDone()
  })
  return (
    <form onSubmit={submit} className="flex flex-col gap-[18px]">
      <Form.TextArea label="Mensagem" value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={4} className="bg-bg" placeholder="Ex.: tô com saudade" />
      <div className="flex items-center gap-4">
        {photo && <img src={photo.url} alt="" className="aspect-square w-24 rounded-[16px] object-cover" />}
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-bg px-4 text-[15px] font-semibold text-ink-body has-focus-visible:outline-2 has-focus-visible:outline-rose-ink">
          <Camera size={18} aria-hidden />
          {photo ? 'Trocar foto' : 'Adicionar foto'}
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
      <p className="text-sm text-ink-2">O celular dela toca e vibra até ela tocar em "Vi!". Se o app estiver fechado, aparece quando ela abrir.</p>
      <ErrorLine message={error} />
      <Button type="submit" disabled={(!body.trim() && !photo) || busy}>
        {busy ? 'Mandando…' : 'Mandar recado'}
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
