// Regras do PRD §4 como funções puras. Nada aqui é salvo: tudo é derivado dos registros.
// A regra da meta também existe em SQL (supabase/migrations/0002_pages_remaining_today.sql):
// mudou uma, muda a outra, e os casos M1 a M6 continuam passando nos dois.
import type { Reading, ReadingLog } from './db'
import { addDays, diffDays, today as dayAt, weekStart } from './day'

type Log = Pick<ReadingLog, 'logged_on' | 'pages' | 'deleted_at'>

const live = <T extends { deleted_at: string | null }>(rows: T[]) => rows.filter((r) => !r.deleted_at)
const sum = (logs: Pick<ReadingLog, 'pages'>[]) => logs.reduce((total, l) => total + l.pages, 0)

// ===== progresso (PRD §4.1) =====

/** Página atual = soma dos registros, limitada entre 0 e o total. */
export const currentPage = (pageCount: number, logs: Log[]) => Math.min(Math.max(sum(live(logs)), 0), pageCount)

/** % arredondada para baixo: 100% só na última página. */
export const percent = (page: number, pageCount: number) => Math.floor((page * 100) / pageCount)

/**
 * Converte o que ela digitou em `pages` a gravar. null = valor inválido (Salvar desabilitado).
 * pages < 0 é uma correção válida, mas a tela pede confirmação ("Voltar para a página N?").
 */
export function pagesFromInput(mode: 'at' | 'read', value: number, current: number, pageCount: number) {
  if (!Number.isInteger(value)) return null
  const pages = mode === 'at' ? value - current : value
  const page = current + pages
  if (pages === 0 || page < 0 || page > pageCount) return null
  return { pages, page }
}

// ===== meta diária (PRD §4.2) =====

const goalFor = (remaining: number, targetEndOn: string, today: string) =>
  Math.ceil(Math.max(remaining, 0) / Math.max(diffDays(targetEndOn, today) + 1, 1))

/** Meta de hoje de uma leitura. null = não entra na meta (sem prazo ou não está lendo). */
export function dailyGoal(
  reading: Pick<Reading, 'status' | 'target_end_on'>,
  pageCount: number,
  logs: Log[],
  today: string,
) {
  if (reading.status !== 'reading' || !reading.target_end_on) return null
  const logsNow = live(logs)
  // calculada com o progresso do início do dia: não muda enquanto ela lê
  const goal = goalFor(pageCount - sum(logsNow.filter((l) => l.logged_on < today)), reading.target_end_on, today)
  const readToday = sum(logsNow.filter((l) => l.logged_on === today))
  return { goal, readToday, left: Math.max(goal - readToday, 0), overdue: today > reading.target_end_on }
}

/** Total do dia (tela Hoje e push): soma do que falta de todas as leituras com prazo. */
export const totalLeftToday = (goals: (ReturnType<typeof dailyGoal>)[]) =>
  goals.reduce((total, g) => total + (g?.left ?? 0), 0)

/** Prévia ao escolher o prazo: "≈ X páginas/dia", com hoje como primeiro dia. */
export const pagesPerDayPreview = (pageCount: number, page: number, targetEndOn: string, today: string) =>
  goalFor(pageCount - page, targetEndOn, today)

// ===== streak (PRD §4.3) =====

/**
 * Streak com 1 congelamento por semana (seg–dom): o primeiro dia sem leitura da semana,
 * em ordem cronológica, é perdoado; o segundo quebra. Hoje nunca conta como falta.
 */
export function streak(logs: Log[], today: string) {
  const positive = new Map<string, number>()
  for (const l of live(logs)) if (l.pages > 0) positive.set(l.logged_on, (positive.get(l.logged_on) ?? 0) + l.pages)
  const read = new Set([...positive.keys()].filter((day) => day <= today))

  let run = 0
  let longest = 0
  let freezeWeek = '' // semana em que o congelamento já foi usado
  const frozen: string[] = []
  const first = [...read].sort()[0]

  for (let day = first; day && day < today; day = addDays(day, 1)) {
    if (read.has(day)) run++
    else if (freezeWeek !== weekStart(day)) {
      freezeWeek = weekStart(day)
      frozen.push(day) // perdoado: não soma, mas não quebra
    } else run = 0
    longest = Math.max(longest, run)
  }

  const current = run + (read.has(today) ? 1 : 0)
  return {
    current,
    longest: Math.max(longest, current),
    frozen,
    freezeUsedThisWeek: freezeWeek === weekStart(today),
  }
}

/**
 * Recuperar um dia (PRD §4.3): ela leu e esqueceu de registrar. Vale um dos últimos 7 dias sem leitura, uma vez por semana
 * (seg–dom, pela semana em que recupera). Registro recuperado = página positiva com `logged_on` antes do dia em que foi criado.
 */
export function recovery(logs: (Log & Pick<ReadingLog, 'created_at'>)[], today: string, timezone: string) {
  const positive = live(logs).filter((l) => l.pages > 0)
  const week = weekStart(today)
  const used = positive.some((l) => {
    const created = dayAt(timezone, new Date(l.created_at))
    return l.logged_on < created && created >= week
  })
  const read = new Set(positive.map((l) => l.logged_on))
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -(i + 1))).filter((d) => !read.has(d))
  return { used, days }
}

// ===== avaliação (PRD §4.5) =====

/** Nota pela posição do dedo nas 5 estrelas: metade esquerda de cada uma = meia. De 1 a 5, de 0,5 em 0,5. */
export const ratingAt = (x: number, width: number) => Math.min(Math.max(Math.ceil((x / width) * 10) / 2, 1), 5)

// ===== tela Hoje (SCREENS §2) =====

export type WeekDay = { day: string; state: 'read' | 'today' | 'frozen' | 'missed' | 'future'; read: boolean }

/** Os 7 dias da semana de hoje (seg–dom) para os foguinhos. */
export function weekDays(logs: Log[], today: string): WeekDay[] {
  const read = new Set(live(logs).filter((l) => l.pages > 0).map((l) => l.logged_on))
  const frozen = new Set(streak(logs, today).frozen)
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(weekStart(today), i)
    const state = day > today ? 'future' : day === today ? 'today' : read.has(day) ? 'read' : frozen.has(day) ? 'frozen' : 'missed'
    return { day, state, read: read.has(day) }
  })
}

/**
 * Qual mensagem da Amelie mostrar no topo da gaveta (SCREENS §2), na ordem:
 * voltou depois de 3+ dias > streak em risco (depois das 20h) > meta batida > mensagem do dia.
 */
export function amelieSituation(logs: Log[], today: string, hour: number, goals: ReturnType<typeof dailyGoal>[]) {
  const days = [...new Set(live(logs).filter((l) => l.pages > 0 && l.logged_on <= today).map((l) => l.logged_on))].sort()
  const last = days.at(-1)
  const away = last ? diffDays(today, last) : 0
  if (away >= 3) return { kind: 'comeback' as const, days: away }
  const { current } = streak(logs, today)
  if (hour >= 20 && last !== today && current > 0) return { kind: 'risk' as const, days: current }
  if (goals.some(Boolean) && totalLeftToday(goals) === 0) return { kind: 'goal' as const, days: current }
  return { kind: 'day' as const, days: current }
}

// ===== estatísticas (SCREENS §8) =====

/** Livros terminados no ano (cada releitura conta) e páginas registradas no ano (correções negativas descontam). */
export function yearTotals(readings: Pick<Reading, 'status' | 'finished_on' | 'deleted_at'>[], logs: Log[], year: number) {
  const inYear = (day: string | null) => !!day && day.startsWith(`${year}-`)
  const yearLogs = live(logs).filter((l) => inYear(l.logged_on))
  // páginas por dia e por mês (correção desconta; dia ou mês que ficou negativo conta 0)
  const byDay = new Map<string, number>()
  for (const l of yearLogs) byDay.set(l.logged_on, (byDay.get(l.logged_on) ?? 0) + l.pages)
  const months = Array.from({ length: 12 }, () => 0)
  for (const l of yearLogs) months[Number(l.logged_on.slice(5, 7)) - 1] += l.pages
  return {
    books: live(readings).filter((r) => r.status === 'finished' && inYear(r.finished_on)).length,
    pages: Math.max(sum(yearLogs), 0),
    months: months.map((m) => Math.max(m, 0)),
    days: [...byDay.values()].filter((p) => p > 0).length,
  }
}

/** Tom do calendário: 0 / 1–9 / 10–24 / 25–49 / 50+ páginas. */
export const heatLevel = (pages: number) => (pages <= 0 ? 0 : pages < 10 ? 1 : pages < 25 ? 2 : pages < 50 ? 3 : 4)

export type CalendarDay = { day: string; pages: number; level: number; frozen: boolean; inYear: boolean; future: boolean }

/** Calendário do ano em semanas (colunas seg–dom), da semana de 1º de janeiro até a de 31 de dezembro. */
export function yearCalendar(logs: Log[], today: string, year: number): CalendarDay[][] {
  const pages = new Map<string, number>()
  for (const l of live(logs)) if (l.pages > 0) pages.set(l.logged_on, (pages.get(l.logged_on) ?? 0) + l.pages)
  const frozen = new Set(streak(logs, today).frozen)
  const weeks: CalendarDay[][] = []
  for (let start = weekStart(`${year}-01-01`); start <= `${year}-12-31`; start = addDays(start, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const day = addDays(start, i)
        const n = pages.get(day) ?? 0
        return { day, pages: n, level: heatLevel(n), frozen: frozen.has(day), inYear: day.startsWith(`${year}-`), future: day > today }
      }),
    )
  }
  return weeks
}

// ===== desafio do Kindle (lojinha) =====

/** Páginas lidas de `from` a `to` (dias inclusive). Correções contam; o total nunca fica negativo. */
export const pagesBetween = (logs: Log[], from: string, to: string) =>
  Math.max(sum(live(logs).filter((l) => l.logged_on >= from && l.logged_on <= to)), 0)
