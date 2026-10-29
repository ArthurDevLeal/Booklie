import { BookOpen, Bone, Candy, Gift, Highlighter, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatDay } from '../lib/day'
import { photoUrl } from '../lib/photos'
import { card, formatPoints as points } from '../lib/points'
import { loadStatement, type Category, type OrderStatus, type ShopItem, type ShopOrder } from '../lib/shop'
import { useDayOf, useRemote } from '../lib/useShop'
import { CountUp } from './CountUp'
import { Sheet } from './Sheet'

// Peças da lojinha usadas pela tela dela (Shop) e pela do Arthur (ShopAdmin).

/** O cartão: saldo no meio, limite e quanto dele a dívida já usou embaixo. */
export function ShopCard({ balance, limit, owner }: { balance: number; limit: number; owner: string }) {
  const { debt, available, usedPct } = card(balance, limit)
  return (
    <section aria-label="Cartão de biscoitinhos" className="relative overflow-hidden rounded-[26px] bg-rose-ink-strong px-5 pt-4 pb-5 text-on-dark shadow-[0_18px_40px_var(--shadow-tint)]">
      <Bone aria-hidden strokeWidth={1.25} className="absolute -top-12 -right-10 size-44 -rotate-[28deg] text-on-dark/10" />
      <div className="relative flex items-center justify-between text-sm font-semibold text-on-dark/85">
        <span>Cartão Amelie</span>
        <span className="truncate pl-3">{owner}</span>
      </div>
      <div className="relative flex flex-col items-center py-7">
        <p className="font-display text-[64px] leading-none font-bold tracking-[-1px] tabular-nums">
          {/* devendo: o número fica positivo e a legenda diz que é dívida */}
          <CountUp value={Math.abs(balance)} />
        </p>
        <p className="mt-2.5 flex items-center gap-1.5 text-[15px] text-on-dark/85">
          <Bone size={16} aria-hidden />
          {debt ? 'biscoitinhos devendo' : 'biscoitinhos de cachorro'}
        </p>
      </div>
      <div className="relative flex justify-between text-[13px] text-on-dark/85 tabular-nums">
        <span>Limite {points(limit)}</span>
        <span>Disponível {points(available)}</span>
      </div>
      <div aria-hidden className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-on-dark/25">
        <div className="h-full rounded-full bg-amber transition-[width] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${usedPct}%` }} />
      </div>
    </section>
  )
}

const CATEGORY_ICON: Record<Category, LucideIcon> = { book: BookOpen, highlighter: Highlighter, sweet: Candy, gift: Gift }

/** Foto do item, ou o ícone da categoria num quadrado claro. */
export function ItemPhoto({ item, className = '' }: { item: Pick<ShopItem, 'photo_path' | 'category'>; className?: string }) {
  const Icon = CATEGORY_ICON[item.category]
  return (
    <div className={`flex aspect-square items-center justify-center overflow-hidden rounded-[16px] bg-surface-2 ${className}`}>
      {item.photo_path ? <img src={photoUrl(item.photo_path)} alt="" decoding="async" className="size-full object-cover" /> : <Icon size={32} aria-hidden className="text-ink-2" />}
    </div>
  )
}

/** Preço com o ossinho. */
export function Price({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-bold tabular-nums ${className}`}>
      <Bone size={15} aria-hidden className="text-accent" />
      {points(value)}
      <span className="sr-only">biscoitinhos</span>
    </span>
  )
}

const STATUS: Record<OrderStatus, [label: string, className: string]> = {
  pending: ['Pendente', 'bg-amber-soft text-amber-ink'],
  delivered: ['Entregue', 'bg-rose text-rose-ink-strong'],
  canceled: ['Cancelado', 'bg-surface-2 text-ink-2'],
  refused: ['Recusado', 'bg-surface-2 text-ink-2'],
}

/** Linha de um pedido; `action` aparece à direita (Cancelar dela, Entregar/Recusar do Arthur). */
export function OrderRow({ order, action }: { order: ShopOrder; action?: ReactNode }) {
  const dayOf = useDayOf()
  const [label, tone] = STATUS[order.status]
  const closed = order.status === 'canceled' || order.status === 'refused'
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold">
            {order.item_name}
            {order.quantity > 1 && <span className="text-ink-2"> ×{order.quantity}</span>}
          </p>
          <p className="text-[13px] text-ink-2">{dayOf(order.created_at)}</p>
        </div>
        <Price value={order.total} className={closed ? 'text-ink-2 line-through' : ''} />
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{label}</span>
      </div>
      {action}
    </li>
  )
}

const KIND_LABEL = { reading: 'Leitura', bonus: 'Bônus', order: 'Resgate' }

/** Extrato (painel `extrato`): leitura, bônus e resgates, do mais novo para o mais antigo. */
export function StatementSheet({ shopId, open, onClose }: { shopId: string; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Extrato" subtitle="Cada página lida vale 1 biscoitinho">
      <Statement shopId={shopId} />
    </Sheet>
  )
}

function Statement({ shopId }: { shopId: string }) {
  const { data, error, reload } = useRemote(() => loadStatement(shopId))
  if (!data) {
    return error ? <RemoteError message={error} onRetry={reload} /> : <p className="py-8 text-center text-[15px] text-ink-2">Carregando…</p>
  }
  if (!data.length) return <p className="py-8 text-center text-[15px] text-ink-2">Nada por aqui ainda. A primeira página lida já entra no extrato.</p>
  return (
    <ul className="divide-y divide-separator">
      {data.map((e) => {
        const off = e.status === 'canceled' || e.status === 'refused'
        return (
          <li key={`${e.kind}-${e.at}-${e.day}`} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold">{e.kind === 'reading' ? `${points(e.points)} páginas lidas` : (e.label ?? KIND_LABEL[e.kind])}</p>
              <p className="text-[13px] text-ink-2">
                {KIND_LABEL[e.kind]} · {formatDay(e.day)}
                {off && ` · ${STATUS[e.status!][0].toLowerCase()}`}
              </p>
            </div>
            <span className={`font-display text-lg font-bold tabular-nums ${off ? 'text-ink-2 line-through' : e.points > 0 ? 'text-green-ink' : 'text-ink'}`}>
              {e.points > 0 ? '+' : '−'}
              {points(Math.abs(e.points))}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** Erro de rede ou do servidor, com "Tentar de novo". */
export function RemoteError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 py-8 text-center">
      <p className="text-[15px] text-ink-body">{message}</p>
      <button type="button" onClick={onRetry} className="h-11 px-4 text-[15px] font-semibold text-accent">
        Tentar de novo
      </button>
    </div>
  )
}
