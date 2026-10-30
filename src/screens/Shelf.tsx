import { Award, FolderHeart, LayoutGrid, Library, List, Quote, Route, Search, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { BookCover } from '../components/BookCover'
import { Swap } from '../components/Swap'
import { IconButton } from '../components/IconButton'
import { SearchField } from '../components/SearchField'
import { ProgressBar } from '../components/ProgressBar'
import { Spine } from '../components/Spine'
import { Stars } from '../components/Stars'
import { coverOf } from '../lib/photos'
import type { Reading } from '../lib/db'
import { currentPage, percent } from '../lib/reading'
import { byTime, lastLog, lastReadLabel, matches, shelfRows, useShelf, type ShelfItem } from '../lib/shelf'
import { useToday } from '../lib/useToday'
import { EmptyState } from '../components/Amelie'

type Status = Reading['status']
const TABS: [Status, string][] = [
  ['reading', 'Lendo'],
  ['want', 'Quero ler'],
  ['finished', 'Lidos'],
  ['abandoned', 'Abandonados'],
]

// SCREENS §5: ordem de cada aba
const ORDER: Record<Status, (a: ShelfItem, b: ShelfItem) => number> = {
  reading: (a, b) => lastLog(b).localeCompare(lastLog(a)),
  want: (a, b) => byTime(b.reading.created_at, a.reading.created_at),
  finished: (a, b) => (b.reading.finished_on ?? '').localeCompare(a.reading.finished_on ?? ''),
  abandoned: (a, b) => byTime(b.reading.updated_at, a.reading.updated_at),
}

// aba e visão lembradas entre aberturas; sem armazenamento (modo privado), só não lembra
const load = <T extends string>(key: string, allowed: readonly T[], fallback: T, wanted?: string): T => {
  if (allowed.includes(wanted as T)) return wanted as T
  try {
    const saved = localStorage.getItem(key) as T | null
    return saved && allowed.includes(saved) ? saved : fallback // valor velho ou estranho: volta ao padrão
  } catch {
    return fallback
  }
}
const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // idem
  }
}

export default function Shelf() {
  const shelf = useShelf()
  const today = useToday()
  const opened = useLocation().state?.tab // "Ver todos" do Hoje abre direto no Quero ler
  const [tab, setTab] = useState<Status>(() =>
    load(
      'estante:aba',
      TABS.map(([s]) => s),
      'reading',
      opened,
    ),
  )
  const [view, setView] = useState(() => load('estante:visao', ['list', 'shelf'] as const, 'list'))
  const [searching, setSearching] = useState(false)
  const [term, setTerm] = useState('')

  useEffect(() => store('estante:aba', tab), [tab])
  useEffect(() => store('estante:visao', view), [view])

  if (!shelf) return null // lê do Dexie em milissegundos: sem spinner (SCREENS, estados globais)

  const items = shelf.filter((i) => i.reading.status === tab && (!term || matches(i.book, term))).sort(ORDER[tab])

  return (
    <main className="flex flex-col gap-[18px] px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-[34px] leading-tight font-bold tracking-[-0.5px]">Estante</h1>
        <div className="flex gap-2.5">
          <MoreMenu />
          <IconButton
            aria-label="Buscar na estante"
            aria-pressed={searching}
            onClick={() => setSearching(!searching)}
            className={searching ? 'glass-tint text-on-wine!' : ''}
          >
            <Search size={20} aria-hidden />
          </IconButton>
          {/* um botão só (não troca de elemento): o foco do teclado/VoiceOver fica nele */}
          <IconButton
            aria-label={view === 'list' ? 'Ver como prateleira' : 'Ver como lista'}
            onClick={() => setView(view === 'list' ? 'shelf' : 'list')}
            className={view === 'shelf' ? 'glass-tint text-on-wine!' : ''} // ! vence o text-ink do IconButton
          >
            {view === 'list' ? <Library size={20} aria-hidden /> : <List size={20} aria-hidden />}
          </IconButton>
        </div>
      </div>

      {searching && (
        <SearchField
          label="Buscar por título ou autor"
          autoFocus
          value={term}
          onChange={setTerm}
          placeholder="Título ou autor"
          onClear={() => (setTerm(''), setSearching(false))}
          clearLabel="Fechar busca"
        />
      )}

      <div role="group" aria-label="Status" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
        {TABS.map(([status, label]) => {
          const active = status === tab
          return (
            <button
              key={status}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(status)}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors duration-200 motion-reduce:transition-none ${active ? 'bg-wine font-semibold text-on-wine' : 'bg-surface-2 font-medium text-ink-body'}`}
            >
              {label}
              <span className={`tabular-nums ${active ? 'text-on-wine/75' : 'text-ink-2'}`}>{shelf.filter((i) => i.reading.status === status).length}</span>
            </button>
          )
        })}
      </div>

      {tab === 'finished' && items.length > 0 && <Shortcut to="/jornada" icon={Route} label="Ver minha jornada" />}

      {/* aba e visão juntas na ordem: a lista entra do lado da aba escolhida */}
      <Swap index={TABS.findIndex(([s]) => s === tab) * 2 + (view === 'shelf' ? 1 : 0)}>
        {items.length === 0 ? (
          <EmptyState message={term ? `Nenhum livro com “${term.trim()}”` : 'Nenhum livro aqui ainda'} />
        ) : view === 'shelf' ? (
          <ShelfView items={items} grouped={tab === 'finished'} />
        ) : tab === 'reading' || tab === 'abandoned' ? (
          <ul>
            {items.map((i) => (
              <li key={i.book.id}>
                <ReadingRow item={i} today={today} />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid grid-cols-3 gap-x-3 gap-y-5">
            {items.map((i) => (
              <li key={i.book.id}>
                <Link to={`/livro/${i.book.id}`} className="flex flex-col gap-1.5">
                  <span className="relative">
                    <BookCover title={i.book.title} url={coverOf(i.book)} color={i.book.spine_color} className="w-full" />
                    {i.reading.reading_number >= 2 && (
                      <span className="absolute right-1.5 bottom-1.5 rounded-lg bg-wine px-1.5 text-[11px] font-bold text-on-wine">{i.reading.reading_number}x</span>
                    )}
                  </span>
                  <span className="line-clamp-2 text-[13px] leading-snug font-semibold">{i.book.title}</span>
                  {i.reading.rating != null && <Stars rating={i.reading.rating} />}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Swap>
    </main>
  )
}

function Shortcut({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link to={to} className="press flex h-9 shrink-0 self-start items-center gap-2 rounded-full border border-rose bg-surface pr-3.5 pl-2.5 text-sm font-bold text-rose-ink-strong">
      <Icon size={18} aria-hidden />
      {label}
    </Link>
  )
}

const MORE: [string, LucideIcon, string][] = [
  ['/conquistas', Award, 'Conquistas'],
  ['/colecoes', FolderHeart, 'Coleções'],
  ['/citacoes', Quote, 'Citações'],
]

/** Ação rápida do topo (estilo menu do iOS): um botão abre Conquistas, Coleções e Citações. Fecha tocando fora ou com Esc. */
function MoreMenu() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <IconButton aria-label="Mais da estante" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className={open ? 'glass-tint text-on-wine!' : ''}>
        <LayoutGrid size={20} aria-hidden />
      </IconButton>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="menu"
            aria-label="Mais da estante"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', bounce: 0.15, visualDuration: 0.25 }}
            className="absolute top-[calc(100%+8px)] right-0 z-30 w-56 origin-top-right divide-y divide-separator overflow-hidden rounded-2xl bg-surface shadow-[0_16px_40px_var(--shadow-tint)]"
          >
            {MORE.map(([to, Icon, label]) => (
              <li key={to} role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false)
                    navigate(to)
                  }}
                  className="flex h-[50px] w-full items-center justify-between px-4 text-left text-[17px] active:bg-surface-2"
                >
                  {label}
                  <Icon size={20} aria-hidden className="text-accent" />
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

function ReadingRow({ item: { book, reading, logs }, today }: { item: ShelfItem; today: string }) {
  const pct = percent(currentPage(book.page_count, logs), book.page_count)
  const abandoned = reading.status === 'abandoned'
  return (
    <Link to={`/livro/${book.id}`} className={`flex items-center gap-4 py-3.5 ${abandoned ? 'opacity-50' : ''}`}>
      <BookCover title={book.title} url={coverOf(book)} color={book.spine_color} className="w-[72px]" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-display text-[19px] leading-tight font-bold">{book.title}</span>
        <span className="truncate text-sm text-ink-2">{book.authors.join(', ')}</span>
        {abandoned ? (
          <span className="mt-1.5 text-[13px] text-ink-2">Parou em {pct}%</span>
        ) : (
          <>
            <span className="mt-1.5 flex items-center gap-2.5">
              <ProgressBar value={pct} className="flex-1" />
              <span className="text-sm font-bold text-accent tabular-nums">{pct}%</span>
            </span>
            <span className="text-[13px] text-ink-2">{lastReadLabel(logs, today)}</span>
          </>
        )}
      </span>
    </Link>
  )
}

// Lidos ficam em prateleiras por ano (canvas); as outras abas, numa prateleira só
function ShelfView({ items, grouped }: { items: ShelfItem[]; grouped: boolean }) {
  const byYear = new Map<string, ShelfItem[]>()
  for (const i of items) {
    const year = grouped ? (i.reading.finished_on?.slice(0, 4) ?? 'Sem data') : ''
    let list = byYear.get(year)
    if (!list) byYear.set(year, (list = []))
    list.push(i)
  }
  // anos do mais novo ao mais velho; "Sem data" por último, como os itens dentro de cada ano
  const groups = [...byYear].sort(([a], [b]) => (a === 'Sem data' ? 1 : b === 'Sem data' ? -1 : b.localeCompare(a)))
  // largura útil: tela − margens (20+20) − respiro da prateleira (12+12); acompanha giro/redimensionamento
  const width = Math.min(useWindowWidth(), 640) - 64

  return (
    <div className="flex flex-col gap-6 pb-4">
      {groups.map(([year, books]) => (
        <section key={year} aria-label={year || 'Prateleira'} className="flex flex-col gap-2.5">
          {year && (
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-[22px] font-bold">{year}</h2>
              <span className="text-sm text-ink-2">{books.length === 1 ? '1 livro' : `${books.length} livros`}</span>
            </div>
          )}
          {shelfRows(books, width).map((row) => (
            <div key={row[0].book.id}>
              <div className="flex h-[190px] items-end gap-1 px-3">
                {row.map((i) => (
                  <Spine key={i.book.id} item={i} />
                ))}
              </div>
              <div aria-hidden className="h-3.5 rounded-[7px] bg-linear-to-b from-wood to-wood-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_10px_18px_var(--shadow-tint)]" />
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

const onResize = (cb: () => void) => {
  addEventListener('resize', cb)
  return () => removeEventListener('resize', cb)
}
const useWindowWidth = () => useSyncExternalStore(onResize, () => innerWidth)
