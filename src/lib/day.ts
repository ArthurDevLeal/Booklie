// Dias são texto 'YYYY-MM-DD'. A conta é feita em UTC para fuso e horário de verão não interferirem.
const DAY_MS = 86_400_000
const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`)

/** "Hoje" no fuso do perfil. Única fonte de "hoje" do app (nunca new Date() direto). */
export function today(timezone: string, now = new Date()): string {
  let format: Intl.DateTimeFormat
  try {
    format = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
  } catch {
    return today('America/Sao_Paulo', now) // fuso inválido no perfil: usa o padrão em vez de quebrar a tela
  }
  // por partes: não depende do formato de data do navegador
  const part = Object.fromEntries(format.formatToParts(now).map((p) => [p.type, p.value]))
  return `${part.year}-${part.month}-${part.day}`
}

export const addDays = (day: string, n: number) => new Date(toUtc(day) + n * DAY_MS).toISOString().slice(0, 10)

/** a − b, em dias. */
export const diffDays = (a: string, b: string) => Math.round((toUtc(a) - toUtc(b)) / DAY_MS)

const short = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** '2026-10-28' → '28 de out' (como no canvas). */
export const formatDay = (day: string) => short.format(toUtc(day)).replace('.', '')

const long = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** '2026-10-28' → 'Quarta, 28 de outubro' (cabeçalho do Hoje). */
export const formatLongDay = (day: string) => {
  const text = long.format(toUtc(day)).replace('-feira', '')
  return text[0].toUpperCase() + text.slice(1)
}

/** Segunda-feira da semana do dia (semana de segunda a domingo). */
export const weekStart = (day: string) => addDays(day, -((new Date(toUtc(day)).getUTCDay() + 6) % 7))

/** Hora (0–23) no fuso do perfil: "streak em risco" vale depois das 20h (MESSAGES.md). */
export function hourIn(timezone: string, now = new Date()) {
  try {
    return Number(new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: 'numeric', hourCycle: 'h23' }).format(now))
  } catch {
    return hourIn('America/Sao_Paulo', now)
  }
}
