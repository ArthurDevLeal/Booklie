import { BookOpen, Bone, Candy, ChevronLeft, CreditCard, Gift, Highlighter, ShoppingBag, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatDay } from '../lib/day'
import { photoUrl } from '../lib/photos'
import { card, formatPoints as points, nextMilestone } from '../lib/points'
import { loadStatement, type Category, type OrderStatus, type ShopItem, type ShopOrder } from '../lib/shop'
import { useBack } from '../lib/useBack'
import { useDayOf, useRemote } from '../lib/useShop'
import { Amelie } from './Amelie'
import { Sheet } from './Sheet'

// Peças da lojinha usadas pela tela dela (Shop) e pela do Arthur (ShopAdmin).

export type HeroAction = { label: string; icon: LucideIcon; onClick: () => void; badge?: number }

/**
 * Topo da lojinha, no jeito de app de banco: fundo vinho com dois brilhos, o saldo enorme e uma fileira de ações de
 * vidro. Devendo, o número fica positivo e a legenda diz que é dívida.
 */
export function ShopHero({ balance, limit, owner, label, actions }: { balance: number; limit: number; owner: string; label: string; actions: HeroAction[] }) {
  const goBack = useBack()
  const { debt, available } = card(balance, limit)
  return (
    <header className="relative overflow-hidden bg-wine px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-16 text-on-dark">
      <div aria-hidden className="absolute -top-60 -left-52 size-[560px] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--rose)_30%,transparent),transparent)]" />
      <div aria-hidden className="absolute top-10 -right-56 size-[540px] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--amber)_20%,transparent),transparent)]" />

      <div className="relative flex items-center justify-between">
        <button type="button" aria-label="Voltar" onClick={goBack} className="glass glass-clear press flex size-11 items-center justify-center rounded-full">
          <ChevronLeft size={24} aria-hidden />
        </button>
        <span className="glass glass-clear flex h-11 items-center gap-2 rounded-full pr-4 pl-1.5 text-[15px] font-semibold">
          <Amelie className="size-8" />
          {owner}
        </span>
      </div>

      <h1 className="relative mt-8 text-[15px] text-on-dark/75">{debt ? `${label}: devendo` : label}</h1>
      <p className="relative mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-[68px] leading-[0.95] font-bold tracking-[-2px] tabular-nums">
          {/* sem animação: o saldo chega do servidor mais de uma vez (cache, depois o atual) e o número rolando confundia */}
          {points(Math.abs(balance))}
        </span>
        <span className="font-display text-xl font-semibold text-on-dark/60">biscoitinhos</span>
      </p>
      <p className="relative mt-2.5 flex items-center gap-1.5 text-sm text-on-dark/75 tabular-nums">
        <CreditCard size={15} aria-hidden />
        {points(available)} disponíveis no cartão, limite {points(limit)}
      </p>

      <nav aria-label="Ações da lojinha" className="relative mt-7 grid gap-2" style={{ gridTemplateColumns: `repeat(${actions.length}, minmax(0, 1fr))` }}>
        {actions.map(({ label: name, icon: Icon, onClick, badge }) => (
          <button key={name} type="button" onClick={onClick} className="group flex flex-col items-center gap-2 text-[13px] font-medium text-on-dark/90">
            <span className="glass glass-clear relative flex h-14 w-full max-w-[78px] items-center justify-center rounded-full transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none">
              <Icon size={22} aria-hidden />
              {!!badge && (
                <span className="absolute -top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber px-1 text-[11px] font-bold text-ink">
                  {badge}
                </span>
              )}
            </span>
            {name}
          </button>
        ))}
      </nav>
    </header>
  )
}

/** Gaveta rosinha que sobe por cima do topo, como no Hoje. */
export function ShopDrawer({ children }: { children: ReactNode }) {
  return (
    <div className="relative -mt-8 flex flex-col gap-8 rounded-t-xl bg-bg px-5 pt-6 pb-[calc(env(safe-area-inset-bottom)+40px)] shadow-[0_-12px_30px_var(--shadow-tint)]">
      {children}
    </div>
  )
}

const SEGMENTS = 24

/**
 * Card de meta em degradê pastel com barra segmentada: o próximo marco (100, 500, 1000, 2000) ou, devendo, quanto do
 * limite a dívida usa.
 */
export function GoalCard({ balance, limit, who }: { balance: number; limit: number; who: 'ela' | 'você' }) {
  const { debt, usedPct } = card(balance, limit)
  const next = nextMilestone(balance)
  const [corner, title, pct, caption, detail] = debt
    ? ['Cartão', 'Pagando a dívida', usedPct, 'do limite usado', `${points(debt)} de ${points(limit)}`]
    : next
      ? ['Próximo marco', `Rumo aos ${points(next)}`, Math.floor((balance / next) * 100), 'do caminho', `${points(balance)} de ${points(next)}`]
      : ['Marcos', 'Todos os marcos!', 100, 'concluído', `${points(balance)} biscoitinhos`]
  const filled = Math.round((pct / 100) * SEGMENTS)
  const hint = debt
    ? who === 'ela'
      ? 'Cada página lida paga 1 biscoitinho da dívida.'
      : 'As próximas páginas dela pagam a dívida primeiro.'
    : null

  return (
    <section aria-label={title} className="flex flex-col gap-4 rounded-[26px] bg-linear-to-br from-rose via-surface to-amber-soft p-5 shadow-[0_10px_30px_var(--shadow-tint)]">
      <div className="flex items-center justify-between">
        <span className="flex size-9 items-center justify-center rounded-full bg-surface text-accent shadow-[0_2px_8px_var(--shadow-tint)]">
          {debt ? <CreditCard size={18} aria-hidden /> : <Bone size={18} aria-hidden />}
        </span>
        <span className="text-[13px] font-medium text-ink-2">{corner}</span>
      </div>
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-1">
          <span className="font-display text-[44px] leading-none font-bold tabular-nums">{pct}</span>
          <span className="font-display text-lg font-bold text-ink-2">%</span>
          <span className="sr-only">{caption}</span>
        </p>
        <p className="pb-1 text-sm font-semibold text-ink-body tabular-nums">{detail}</p>
      </div>
      <div aria-hidden className="flex h-5 gap-[3px]">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span key={i} className={`flex-1 rounded-[3px] ${i < filled ? (debt ? 'bg-amber-ink' : 'bg-ink') : 'bg-ink/12'}`} />
        ))}
      </div>
      {hint && <p className="-mt-1 text-sm text-amber-ink">{hint}</p>}
    </section>
  )
}

/** Título de seção da gaveta, com um complemento à direita. */
export function SectionTitle({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="font-display text-[21px] font-bold">{title}</h2>
      {aside && <span className="text-sm text-ink-2">{aside}</span>}
    </div>
  )
}

const CATEGORY_ICON: Record<Category, LucideIcon> = { book: BookOpen, highlighter: Highlighter, sweet: Candy, gift: Gift }

/** Foto do item, ou o ícone da categoria num quadrado claro. */
export function ItemPhoto({ item, className = '' }: { item: Pick<ShopItem, 'photo_path' | 'category'>; className?: string }) {
  const Icon = CATEGORY_ICON[item.category]
  return (
    <div className={`flex aspect-square items-center justify-center overflow-hidden rounded-[16px] bg-linear-to-br from-surface-2 to-rose/60 ${className}`}>
      {item.photo_path ? <img src={photoUrl(item.photo_path)} alt="" decoding="async" className="size-full object-cover" /> : <Icon size={30} strokeWidth={1.75} aria-hidden className="text-rose-ink" />}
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

/** Card branco com uma lista; o vazio vira uma frase dentro do card. */
export function ListCard({ empty, children }: { empty: string; children: ReactNode[] }) {
  return (
    <div className="rounded-[22px] bg-surface px-4 shadow-[0_1px_0_var(--separator),0_8px_24px_var(--shadow-tint)]">
      {children.length ? <ul className="divide-y divide-separator">{children}</ul> : <p className="py-5 text-[15px] text-ink-2">{empty}</p>}
    </div>
  )
}

/** Linha de um pedido; `action` aparece embaixo (Cancelar dela, Entreguei/Recusar do Arthur). */
export function OrderRow({ order, action }: { order: ShopOrder; action?: ReactNode }) {
  const dayOf = useDayOf()
  const [label, tone] = STATUS[order.status]
  const closed = order.status === 'canceled' || order.status === 'refused'
  return (
    <li className="flex flex-col gap-2.5 py-3.5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink-body">
          <ShoppingBag size={18} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold">
            {order.item_name}
            {order.quantity > 1 && <span className="text-ink-2"> ×{order.quantity}</span>}
          </p>
          <p className="flex items-center gap-2 text-[13px] text-ink-2">
            {dayOf(order.created_at)}
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tone}`}>{label}</span>
          </p>
        </div>
        <Price value={order.total} className={closed ? 'text-ink-2 line-through' : ''} />
      </div>
      {action}
    </li>
  )
}

const KIND: Record<'reading' | 'bonus' | 'order', [label: string, icon: LucideIcon]> = {
  reading: ['Leitura', BookOpen],
  bonus: ['Bônus', Gift],
  order: ['Resgate', ShoppingBag],
}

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
        const [kind, Icon] = KIND[e.kind]
        return (
          <li key={`${e.kind}-${e.at}-${e.day}`} className="flex items-center gap-3 py-3">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${e.points > 0 ? 'bg-rose text-rose-ink-strong' : 'bg-surface-2 text-ink-body'}`}>
              <Icon size={18} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold">{e.kind === 'reading' ? `${points(e.points)} páginas lidas` : (e.label ?? kind)}</p>
              <p className="text-[13px] text-ink-2">
                {kind}, {formatDay(e.day)}
                {off && `, ${STATUS[e.status!][0].toLowerCase()}`}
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
