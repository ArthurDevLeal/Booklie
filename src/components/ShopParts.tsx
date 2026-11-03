import { BookOpen, Bone, Candy, ChevronLeft, CreditCard, Eye, EyeOff, Gift, Highlighter, Nfc, ShoppingBag, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { formatDay } from '../lib/day'
import { photoUrl } from '../lib/photos'
import { card, formatPoints as points, nextMilestone } from '../lib/points'
import { PREF, usePref } from '../lib/prefs'
import { loadStatement, type Category, type OrderStatus, type ShopItem, type ShopOrder, type StatementEntry } from '../lib/shop'
import { useBack } from '../lib/useBack'
import { useDayOf, useRemote } from '../lib/useShop'
import { Amelie } from './Amelie'
import { IconButton } from './IconButton'
import { Sheet } from './Sheet'
import { WineField } from './WineField'

// Peças da lojinha usadas pela tela dela (Shop) e pela do Arthur (ShopAdmin).

export type HeroAction = { label: string; icon: LucideIcon; onClick: () => void; badge?: number }

type HeroProps = { title: string; balance: number; limit: number; owner: string; label: string; actions: HeroAction[] }

/**
 * Início da lojinha no jeito de app de banco: saudação, saldo grande com o olho para esconder, o cartão Biscoitinho
 * (vinho vivo, chip e o disponível) e a fileira de ações redondas. Devendo, o número fica positivo em âmbar e a legenda diz.
 */
export function ShopHero({ title, balance, limit, owner, label, actions }: HeroProps) {
  const goBack = useBack()
  const { debt, available } = card(balance, limit)
  const [hidden, setHidden] = usePref<boolean>(PREF.hideBalance, false)
  const show = (n: number) => (hidden ? '••••' : points(n))
  return (
    <header className="flex flex-col gap-6 px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
      <div className="flex items-center gap-3">
        <IconButton aria-label="Voltar" onClick={goBack}>
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-2">Lojinha da Amelie</p>
          <h1 className="truncate font-display text-[22px] leading-tight font-bold tracking-[-0.3px]">{title}</h1>
        </div>
        <IconButton aria-label={hidden ? 'Mostrar saldo' : 'Esconder saldo'} aria-pressed={hidden} onClick={() => setHidden(!hidden)}>
          {hidden ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
        </IconButton>
      </div>

      <div>
        <p className="text-[15px] text-ink-2">{debt ? `${label}: devendo` : label}</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          {/* sem animação: o saldo chega do servidor mais de uma vez (cache, depois o atual) e o número rolando confundia */}
          <span className={`font-display text-[52px] leading-none font-extrabold tracking-[-2px] tabular-nums ${debt ? 'text-amber-ink' : ''}`}>{show(Math.abs(balance))}</span>
          <span className="text-lg font-semibold text-ink-2">biscoitinhos</span>
        </p>
      </div>

      <BankCard owner={owner} available={show(available)} limit={show(limit)} />

      <nav aria-label="Ações da lojinha" className="grid gap-2" style={{ gridTemplateColumns: `repeat(${actions.length}, minmax(0, 1fr))` }}>
        {actions.map(({ label: name, icon: Icon, onClick, badge }) => (
          <button key={name} type="button" onClick={onClick} className="group flex flex-col items-center gap-2 text-[13px] font-medium text-ink-body">
            <span className="relative flex size-14 items-center justify-center rounded-full bg-surface text-accent transition-transform duration-150 group-active:scale-92 motion-reduce:transition-none">
              <Icon size={22} aria-hidden />
              {!!badge && (
                <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-wine px-1 text-[11px] font-bold text-on-wine ring-2 ring-bg">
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

/** O cartão Biscoitinho: proporção de cartão de verdade, no pano vinho vivo, com chip, aproximação e o disponível. */
function BankCard({ owner, available, limit }: { owner: string; available: string; limit: string }) {
  return (
    <div className="relative aspect-[1.586] w-full overflow-hidden rounded-[22px] text-on-wine shadow-[0_18px_40px_var(--shadow-wine)]">
      <WineField className="absolute inset-0" />
      {/* brilho de plástico: luz no canto de cima, sombra embaixo */}
      <div aria-hidden className="absolute inset-0 bg-linear-to-br from-on-wine/14 via-transparent to-ink-dark/35" />
      <div className="relative flex h-full flex-col justify-between p-5">
        <div className="flex items-start justify-between">
          <span className="flex items-center gap-2 font-display text-lg font-extrabold tracking-[-0.3px]">
            <Amelie className="size-7 ring-2 ring-on-wine/30" />
            BookLie
          </span>
          <Nfc size={24} aria-hidden className="text-on-wine/80" />
        </div>
        {/* chip dourado */}
        <span aria-hidden className="grid h-8 w-11 grid-cols-3 gap-px overflow-hidden rounded-md bg-amber-ink/40 bg-linear-to-br from-amber to-paper p-px">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="bg-linear-to-br from-amber/90 to-paper/90" />
          ))}
        </span>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-on-wine/70">Titular</p>
            <p className="truncate text-[17px] font-semibold">{owner}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-on-wine/70">Disponível para gastar</p>
            <p className="font-display text-xl leading-tight font-extrabold tabular-nums">{available}</p>
            <p className="text-xs text-on-wine/70 tabular-nums">limite de {limit}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Corpo da lojinha, abaixo do início. */
export function ShopDrawer({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-8 px-5 pt-8 pb-[calc(env(safe-area-inset-bottom)+40px)]">{children}</div>
}

/** Últimas movimentações no início, como no banco; o extrato inteiro abre no painel. Remonte com `key` para recarregar. */
export function RecentMoves({ shopId, onAll }: { shopId: string; onAll: () => void }) {
  const { data, error, reload } = useRemote(() => loadStatement(shopId))
  return (
    <section aria-labelledby="movimentacoes">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="movimentacoes" className="font-display text-[21px] font-bold">
          Últimas movimentações
        </h2>
        <button type="button" onClick={onAll} className="text-[15px] font-semibold text-accent">
          Ver extrato
        </button>
      </div>
      {!data ? (
        error ? (
          <RemoteError message={error} onRetry={reload} />
        ) : (
          <div aria-busy="true" aria-label="Carregando movimentações" className="flex flex-col gap-2 rounded-[22px] bg-surface p-4">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-10 animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />
            ))}
          </div>
        )
      ) : (
        <ListCard empty="Nada por aqui ainda. A primeira página lida já entra no extrato.">
          {data.slice(0, 4).map((e) => (
            <StatementRow key={`${e.kind}-${e.at}-${e.day}`} entry={e} />
          ))}
        </ListCard>
      )}
    </section>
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
    <section aria-label={title} className="flex flex-col gap-4 rounded-[26px] bg-surface p-5">
      <div className="flex items-center justify-between">
        <span className="flex size-9 items-center justify-center rounded-full bg-rose text-accent">
          {debt ? <CreditCard size={18} aria-hidden /> : <Bone size={18} aria-hidden />}
        </span>
        <span className="text-[13px] font-medium text-ink-2">{corner}</span>
      </div>
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-1">
          <span className="font-display text-[44px] leading-none font-extrabold tracking-[-1.5px] tabular-nums">{pct}</span>
          <span className="font-display text-lg font-bold text-ink-2">%</span>
          <span className="sr-only">{caption}</span>
        </p>
        <p className="pb-1 text-sm font-semibold text-ink-body tabular-nums">{detail}</p>
      </div>
      <div aria-hidden className="flex h-5 gap-[3px]">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span key={i} className={`flex-1 rounded-[3px] ${i < filled ? (debt ? 'bg-amber-ink' : 'bg-wine') : 'bg-surface-2'}`} />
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
      {item.photo_path ? (
        <img
          src={photoUrl(item.photo_path)}
          alt=""
          decoding="async"
          // PNG/WebP vêm recortados (sem fundo): o produto flutua sobre o degradê com sombra; JPEG cobre o quadrado
          className={/\.(png|webp)$/.test(item.photo_path) ? 'size-full object-contain p-[9%] drop-shadow-[0_10px_12px_var(--shadow-tint)]' : 'size-full object-cover'}
        />
      ) : (
        <Icon size={30} strokeWidth={1.75} aria-hidden className="text-rose-ink" />
      )}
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
    <div className="rounded-[22px] bg-surface px-4">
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
      {data.map((e) => (
        <StatementRow key={`${e.kind}-${e.at}-${e.day}`} entry={e} />
      ))}
    </ul>
  )
}

/** Uma movimentação: ícone do tipo, o que foi e quando, e o valor (entrada em verde, saída em tinta, cancelada riscada). */
function StatementRow({ entry: e }: { entry: StatementEntry }) {
  const off = e.status === 'canceled' || e.status === 'refused'
  const [kind, Icon] = KIND[e.kind]
  return (
    <li className="flex items-center gap-3 py-3">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${e.points > 0 ? 'bg-rose text-accent' : 'bg-surface-2 text-ink-body'}`}>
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

const TAPE = 'BLOQUEADO • FECHADO PARA MANUTENÇÃO • '

/** Uma faixa de "não ultrapasse" de canto a canto; o texto corre devagar (parado com movimento reduzido). */
function Tape({ flip }: { flip?: boolean }) {
  return (
    <div
      className="absolute top-1/2 left-1/2 flex h-12 w-[160vmax] items-center overflow-hidden bg-tape text-ink-dark shadow-[0_8px_24px_var(--shadow-dark)]"
      // atan2 em CSS: o ângulo da diagonal da tela, então a faixa vai de uma ponta à outra em qualquer aparelho
      style={{ transform: `translate(-50%, -50%) rotate(calc(${flip ? -1 : 1} * atan2(100dvh, 100vw)))` }}
    >
      <motion.p
        className="flex shrink-0 font-display text-lg font-extrabold tracking-wide whitespace-pre"
        animate={{ x: flip ? ['-50%', '0%'] : ['0%', '-50%'] }}
        transition={{ duration: 40, ease: 'linear', repeat: Infinity }}
      >
        {TAPE.repeat(24)}
      </motion.p>
    </div>
  )
}

/** A lojinha dela fechada pelo Arthur: faixas amarelas em X por cima de tudo e a placa no meio. Só dá para voltar. */
export function ClosedTape() {
  const goBack = useBack()
  return (
    <div role="dialog" aria-modal="true" aria-label="Lojinha fechada para manutenção" className="fixed inset-0 z-40 overflow-hidden bg-ink-dark/75">
      <Tape />
      <Tape flip />
      <div className="absolute top-[calc(env(safe-area-inset-top)+12px)] left-5">
        <IconButton aria-label="Voltar" onClick={goBack}>
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
      </div>
      <div className="absolute inset-0 flex items-center justify-center p-8">
        <div className="-rotate-3 rounded-[18px] border-4 border-ink-dark bg-tape px-7 py-5 text-center text-ink-dark shadow-[0_12px_32px_var(--shadow-dark)]">
          <p className="font-display text-[40px] leading-none font-extrabold tracking-[-1px]">BLOQUEADO</p>
          <p className="mt-2 text-[15px] font-bold">Fechado para manutenção</p>
        </div>
      </div>
    </div>
  )
}
