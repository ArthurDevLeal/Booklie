// Selos e desafios (PRD §4.9): funções puras sobre os dados do Dexie. O pagamento em biscoitinhos é do servidor (shop_claim_reward).
import type { Book, Collection, Profile, Quote, Reading, ReadingLog } from './db'
import { addDays, weekStart } from './day'
import { streak, yearTotals } from './reading'

/** Biscoitinhos por tipo. Mesma tabela de shop_reward_points (0009_rewards.sql): mudou uma, muda a outra. */
export const REWARD = { badge: 50, week: 100, month: 300, year: 1000 } as const

export type AchievementData = {
  books: Book[]
  readings: Reading[]
  logs: ReadingLog[]
  quotes: Quote[]
  collections: Collection[]
  profile: Pick<Profile, 'year_goal'> | undefined
  today: string
}

/** Ícone por nome (a tela escolhe o componente do lucide): o módulo fica puro. */
export type BadgeIcon = 'book' | 'books' | 'library' | 'flame' | 'pages' | 'weight' | 'repeat' | 'quote' | 'folder' | 'clock'

export type Badge = { id: string; title: string; hint: string; icon: BadgeIcon; goal: number; value: (s: Summary) => number }

/** Os números que os selos olham, calculados uma vez. */
type Summary = { finished: number; longestStreak: number; pages: number; bigBook: number; rereads: number; quotes: number; collections: number; onTime: number }

export function summarize(d: AchievementData): Summary {
  const live = <T extends { deleted_at: string | null }>(rows: T[]) => rows.filter((r) => !r.deleted_at)
  const books = new Map(live(d.books).map((b) => [b.id, b]))
  const readings = live(d.readings).filter((r) => books.has(r.book_id))
  const finished = readings.filter((r) => r.status === 'finished')
  return {
    finished: finished.length,
    longestStreak: streak(d.logs, d.today).longest,
    pages: Math.max(live(d.logs).reduce((t, l) => t + l.pages, 0), 0),
    bigBook: finished.some((r) => books.get(r.book_id)!.page_count >= 500) ? 1 : 0,
    rereads: finished.filter((r) => r.reading_number >= 2).length,
    quotes: live(d.quotes).length,
    collections: live(d.collections).length,
    onTime: finished.filter((r) => r.target_end_on && r.finished_on && r.finished_on <= r.target_end_on).length,
  }
}

// a ordem é a da tela: do mais fácil ao mais difícil em cada família
export const BADGES: Badge[] = [
  { id: 'first_book', title: 'Primeiro livro', hint: 'Terminar um livro', icon: 'book', goal: 1, value: (s) => s.finished },
  { id: 'books_5', title: 'Cinco livros', hint: 'Terminar 5 livros', icon: 'books', goal: 5, value: (s) => s.finished },
  { id: 'books_10', title: 'Dez livros', hint: 'Terminar 10 livros', icon: 'books', goal: 10, value: (s) => s.finished },
  { id: 'books_25', title: 'Biblioteca', hint: 'Terminar 25 livros', icon: 'library', goal: 25, value: (s) => s.finished },
  { id: 'streak_7', title: 'Uma semana', hint: '7 dias seguidos lendo', icon: 'flame', goal: 7, value: (s) => s.longestStreak },
  { id: 'streak_30', title: 'Um mês', hint: '30 dias seguidos lendo', icon: 'flame', goal: 30, value: (s) => s.longestStreak },
  { id: 'streak_100', title: 'Cem dias', hint: '100 dias seguidos lendo', icon: 'flame', goal: 100, value: (s) => s.longestStreak },
  { id: 'pages_1000', title: 'Mil páginas', hint: 'Registrar 1.000 páginas', icon: 'pages', goal: 1000, value: (s) => s.pages },
  { id: 'pages_5000', title: 'Cinco mil', hint: 'Registrar 5.000 páginas', icon: 'pages', goal: 5000, value: (s) => s.pages },
  { id: 'big_book', title: 'Livrão', hint: 'Terminar um livro de 500+ páginas', icon: 'weight', goal: 1, value: (s) => s.bigBook },
  { id: 'on_time', title: 'No prazo', hint: 'Terminar antes do prazo', icon: 'clock', goal: 1, value: (s) => s.onTime },
  { id: 'reread', title: 'De novo!', hint: 'Terminar uma releitura', icon: 'repeat', goal: 1, value: (s) => s.rereads },
  { id: 'first_quote', title: 'Guardei esse', hint: 'Guardar uma citação', icon: 'quote', goal: 1, value: (s) => s.quotes },
  { id: 'quotes_10', title: 'Colecionadora de trechos', hint: 'Guardar 10 citações', icon: 'quote', goal: 10, value: (s) => s.quotes },
  { id: 'first_collection', title: 'Do meu jeito', hint: 'Criar uma coleção', icon: 'folder', goal: 1, value: (s) => s.collections },
]

// ===== desafios =====

export type Challenge = { key: string; kind: 'week' | 'month' | 'year'; title: string; reason: string; value: number; goal: number | null; done: boolean; endsOn: string }

const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
const lastDayOfMonth = (day: string) => addDays(`${nextMonth(day)}-01`, -1)
function nextMonth(day: string) {
  const [y, m] = day.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}

/** Semana: ler em 5 dias (seg–dom). Mês: terminar 2 livros. Ano: a meta de livros que ela escolheu (null = ainda não escolheu). */
export function challenges(d: AchievementData): Challenge[] {
  const monday = weekStart(d.today)
  const sunday = addDays(monday, 6)
  const days = new Set(d.logs.filter((l) => !l.deleted_at && l.pages > 0 && l.logged_on >= monday && l.logged_on <= sunday).map((l) => l.logged_on)).size
  const month = d.today.slice(0, 7)
  const monthBooks = d.readings.filter((r) => !r.deleted_at && r.status === 'finished' && r.finished_on?.startsWith(month)).length
  const year = Number(d.today.slice(0, 4))
  const yearBooks = yearTotals(d.readings, d.logs, year).books
  const goal = d.profile?.year_goal ?? null
  return [
    { key: `week:${monday}`, kind: 'week', title: 'Ler em 5 dias da semana', reason: 'Desafio da semana: 5 dias lendo', value: days, goal: 5, done: days >= 5, endsOn: sunday },
    {
      key: `month:${month}`,
      kind: 'month',
      title: `Terminar 2 livros em ${monthName.format(Date.parse(`${month}-01T00:00:00Z`))}`,
      reason: `Desafio do mês: 2 livros em ${monthName.format(Date.parse(`${month}-01T00:00:00Z`))}`,
      value: monthBooks,
      goal: 2,
      done: monthBooks >= 2,
      endsOn: lastDayOfMonth(d.today),
    },
    {
      key: `year:${year}`,
      kind: 'year',
      title: goal ? `${goal} livros em ${year}` : `Meta de ${year}`,
      reason: `Desafio do ano: ${goal} livros em ${year}`,
      value: yearBooks,
      goal,
      done: !!goal && yearBooks >= goal,
      endsOn: `${year}-12-31`,
    },
  ]
}

/** O que já foi conquistado: chave do servidor, motivo do extrato e o título para a comemoração. */
export function earned(d: AchievementData) {
  const s = summarize(d)
  return [
    ...BADGES.filter((b) => b.value(s) >= b.goal).map((b) => ({ key: `badge:${b.id}`, reason: `Selo ${b.title}`, title: `Selo ${b.title}`, points: REWARD.badge })),
    ...challenges(d)
      .filter((c) => c.done)
      .map((c) => ({ key: c.key, reason: c.reason, title: c.kind === 'week' ? 'Desafio da semana' : c.kind === 'month' ? 'Desafio do mês' : 'Desafio do ano', points: REWARD[c.kind] })),
  ]
}
