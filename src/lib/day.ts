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

/** Segunda-feira da semana do dia (semana de segunda a domingo). */
export const weekStart = (day: string) => addDays(day, -((new Date(toUtc(day)).getUTCDay() + 6) % 7))
