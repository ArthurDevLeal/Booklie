import { Award, Ban, Bell, Bone, ChevronRight, Gift, PackageCheck, ShoppingBag, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { noticeText } from '../lib/messages'
import { formatPoints as points } from '../lib/points'
import { loadMe, loadNotices, markNoticesRead, type NoticeKind, type ShopMe } from '../lib/shop'
import { usePanel } from '../lib/usePanel'
import { useDayOf, useRemote } from '../lib/useShop'
import { IconButton } from './IconButton'
import { Sheet } from './Sheet'
import { RemoteError } from './ShopParts'

const ICON: Record<NoticeKind, LucideIcon> = { milestone: Bone, redeemed: ShoppingBag, canceled: Ban, delivered: PackageCheck, refused: Ban, bonus: Gift, reward: Award }

/** Sino do Hoje (SCREENS §2): avisos da lojinha no painel `avisos`, com bolinha quando há não lidos. */
export function Notices({ me, clear }: { me?: ShopMe; clear?: boolean }) {
  const panel = usePanel()
  const unread = me?.unread ?? 0
  return (
    <>
      <IconButton aria-label={unread ? `Avisos, ${unread} novos` : 'Avisos'} onClick={() => panel.open('avisos')} clear={clear} className="relative">
        <Bell size={20} aria-hidden />
        {unread > 0 && <span aria-hidden className="absolute top-2 right-2.5 size-2.5 rounded-full bg-rose-ink ring-2 ring-surface" />}
      </IconButton>
      <Sheet open={panel.panel === 'avisos'} onClose={panel.close} title="Avisos">
        <NoticeList />
        {me?.shop && (
          <Link to="/loja" className="mt-2 flex h-12 items-center justify-center gap-1 text-[15px] font-semibold text-accent">
            Abrir a lojinha
            <ChevronRight size={18} aria-hidden />
          </Link>
        )}
      </Sheet>
    </>
  )
}

function NoticeList() {
  const dayOf = useDayOf()
  const { data, error, reload } = useRemote(async () => {
    const list = await loadNotices()
    // a lista já veio com os não lidos marcados; agora o sino pode apagar a bolinha
    if (list.some((n) => !n.read_at)) void markNoticesRead().then(loadMe).catch(() => {})
    return list
  })

  if (!data) return error ? <RemoteError message={error} onRetry={reload} /> : <p className="py-8 text-center text-[15px] text-ink-2">Carregando…</p>
  if (!data.length) return <p className="py-8 text-center text-[15px] text-ink-2">Nenhum aviso por enquanto. A Amelie fica de orelha em pé.</p>
  return (
    <ul className="divide-y divide-separator">
      {data.map((n) => {
        const Icon = ICON[n.kind]
        return (
          <li key={n.id} className="flex items-start gap-3 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rose text-rose-ink-strong">
              <Icon size={20} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-[15px] leading-snug ${n.read_at ? 'text-ink-body' : 'font-semibold text-ink'}`}>{noticeText(n.kind, n.data)}</p>
              <p className="mt-0.5 text-[13px] text-ink-2">
                {dayOf(n.created_at)}
                {!n.read_at && <span className="sr-only">, novo</span>}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Entrada da lojinha no Hoje, logo abaixo da Amelie e do foguinho. Some para quem não tem loja. */
export function ShopEntry({ me }: { me?: ShopMe }) {
  if (!me || (!me.shop && !me.is_manager)) return null
  const shop = me.shop
  const detail = !shop
    ? 'Abrir a lojinha'
    : shop.role === 'manager'
      ? shop.balance < 0
        ? `${shop.customer_name} está devendo ${points(-shop.balance)}`
        : `${shop.customer_name} tem ${points(shop.balance)} biscoitinhos`
      : shop.balance < 0
        ? `Devendo ${points(-shop.balance)} biscoitinhos`
        : `${points(shop.balance)} biscoitinhos`
  return (
    <Link to="/loja" className="flex items-center gap-3 rounded-[22px] bg-surface px-3.5 py-3 shadow-[0_8px_24px_var(--shadow-tint)]">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-rose text-rose-ink-strong">
        <Bone size={22} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-display text-[17px] font-bold">Lojinha da Amelie</span>
        <span className={`truncate text-sm tabular-nums ${shop && shop.balance < 0 ? 'font-semibold text-amber-ink' : 'text-ink-2'}`}>{detail}</span>
      </span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-2" />
    </Link>
  )
}
