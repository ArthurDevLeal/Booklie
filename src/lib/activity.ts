// Atividade dela no app (lojinha do Arthur): contas puras sobre as linhas de `shop_activity`.

/** Linha de `shop_activity`: um evento do app ou um registro de páginas. day = dia no fuso dela. */
export type Activity = { day: string; at: string; kind: 'open' | 'close' | 'timer' | 'pages'; minutes: number | null; pages: number | null; title: string | null }

/** Do abrir ao fechar. end null = não fechou (ainda no app, ou o iPhone matou o app sem avisar). */
export type Visit = { start: string; end: string | null; minutes: number }

export type Day = { day: string; visits: Visit[]; appMinutes: number; timerMinutes: number; pages: number; rows: Activity[] }

const minutesBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 60_000)

/** Junta cada abriu com o fechou seguinte. Fechou sem abrir (antes do período) fica de fora. */
export function visits(rows: Activity[]): (Visit & { day: string })[] {
  const out: (Visit & { day: string })[] = []
  let open: Activity | null = null
  for (const r of [...rows].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    if (r.kind === 'open') {
      if (open) out.push({ day: open.day, start: open.at, end: null, minutes: 0 })
      open = r
    } else if (r.kind === 'close' && open) {
      out.push({ day: open.day, start: open.at, end: r.at, minutes: minutesBetween(open.at, r.at) })
      open = null
    }
  }
  if (open) out.push({ day: open.day, start: open.at, end: null, minutes: 0 })
  return out
}

/** Um resumo por dia, do mais novo ao mais antigo. A visita conta no dia em que ela abriu. */
export function byDay(rows: Activity[]): Day[] {
  const days = new Map<string, Day>()
  const get = (day: string) => days.get(day) ?? days.set(day, { day, visits: [], appMinutes: 0, timerMinutes: 0, pages: 0, rows: [] }).get(day)!
  for (const v of visits(rows)) {
    const d = get(v.day)
    d.visits.push(v)
    d.appMinutes += v.minutes
  }
  for (const r of rows) {
    if (r.kind === 'timer') get(r.day).timerMinutes += r.minutes ?? 0
    if (r.kind === 'pages') get(r.day).pages += r.pages ?? 0
    if (r.kind === 'timer' || r.kind === 'pages') get(r.day).rows.push(r)
  }
  return [...days.values()].sort((a, b) => b.day.localeCompare(a.day))
}

/** 95 → "1 h 35 min". */
export const duration = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`)
