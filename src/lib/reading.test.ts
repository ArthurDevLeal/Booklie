import { describe, expect, it } from 'vitest'
import { addDays } from './day'
import { amelieSituation, currentPage, dailyGoal, pagesFromInput, pagesPerDayPreview, percent, ratingAt, streak, totalLeftToday, weekDays, yearCalendar, yearTotals, heatLevel, pagesBetween, recovery } from './reading'

// Casos do PRD §6. Hoje = quinta, 29/10/2026 (semana de seg 26/10 a dom 01/11).
const HOJE = '2026-10-29'
const log = (logged_on: string, pages: number, deleted_at: string | null = null) => ({ logged_on, pages, deleted_at })
const lendo = (target_end_on: string | null) => ({ status: 'reading' as const, target_end_on })
const em = (dias: number) => addDays(HOJE, dias)

describe('meta diária (PRD §4.2)', () => {
  it('M1: 300 págs, 0 lidas, prazo em 10 dias contando hoje → meta 30', () => {
    expect(dailyGoal(lendo(em(9)), 300, [], HOJE)).toMatchObject({ goal: 30, left: 30 })
  })

  it('M2: M1 e leu 12 hoje → falta 18, meta continua 30', () => {
    expect(dailyGoal(lendo(em(9)), 300, [log(HOJE, 12)], HOJE)).toMatchObject({ goal: 30, readToday: 12, left: 18 })
  })

  it('M3: ontem leu 50 (restam 250), prazo em 9 dias → meta 28 (ceil 27,8)', () => {
    expect(dailyGoal(lendo(em(8)), 300, [log(em(-1), 50)], HOJE)).toMatchObject({ goal: 28 })
  })

  it('M4: prazo era ontem, restam 40 → meta 40 e prazo vencido', () => {
    expect(dailyGoal(lendo(em(-1)), 300, [log(em(-3), 260)], HOJE)).toMatchObject({ goal: 40, overdue: true })
  })

  it('M5: leitura sem prazo não entra na meta nem no total', () => {
    const semPrazo = dailyGoal(lendo(null), 300, [], HOJE)
    expect(semPrazo).toBeNull()
    expect(totalLeftToday([semPrazo, dailyGoal(lendo(em(9)), 300, [], HOJE)])).toBe(30)
  })

  it('M6: leu mais que a meta → falta 0, nunca negativo', () => {
    expect(dailyGoal(lendo(em(9)), 300, [log(HOJE, 45)], HOJE)).toMatchObject({ goal: 30, left: 0 })
  })

  it('prazo hoje não é vencido; só quem não está lendo fica de fora', () => {
    expect(dailyGoal(lendo(HOJE), 300, [log(em(-1), 100)], HOJE)).toMatchObject({ goal: 200, overdue: false })
    expect(dailyGoal({ status: 'want', target_end_on: em(9) }, 300, [], HOJE)).toBeNull()
  })

  it('registro apagado não conta na meta', () => {
    expect(dailyGoal(lendo(em(8)), 300, [log(em(-1), 50, '2026-10-29T10:00:00Z')], HOJE)).toMatchObject({ goal: 34 })
  })

  it('prévia do prazo usa a mesma fórmula', () => {
    expect(pagesPerDayPreview(300, 0, em(9), HOJE)).toBe(30)
  })
})

describe('progresso (PRD §4.1)', () => {
  it('P1: "estou na página 142", atual 120 → grava 22', () => {
    expect(pagesFromInput('at', 142, 120, 336)).toEqual({ pages: 22, page: 142 })
  })

  it('P2: registro apagado → página atual e % recalculam', () => {
    const logs = [log(em(-1), 100), log(HOJE, 50, '2026-10-29T10:00:00Z')]
    expect(currentPage(300, logs)).toBe(100)
    expect(percent(100, 300)).toBe(33)
  })

  it('"li N páginas", correção negativa e valores inválidos', () => {
    expect(pagesFromInput('read', 20, 120, 336)).toEqual({ pages: 20, page: 140 })
    expect(pagesFromInput('at', 100, 120, 336)).toEqual({ pages: -20, page: 100 })
    expect(pagesFromInput('at', 120, 120, 336)).toBeNull() // pages = 0
    expect(pagesFromInput('read', 300, 120, 336)).toBeNull() // passaria do total
    expect(pagesFromInput('at', -1, 120, 336)).toBeNull()
    expect(pagesFromInput('read', 2.5, 120, 336)).toBeNull()
  })

  it('página atual fica entre 0 e o total; 100% só na última página', () => {
    expect(currentPage(300, [log(HOJE, 400)])).toBe(300)
    expect(currentPage(300, [log(HOJE, -10)])).toBe(0)
    expect(percent(299, 300)).toBe(99)
    expect(percent(300, 300)).toBe(100)
    expect(percent(29, 100)).toBe(29) // 29/100*100 daria 28,999…
  })
})

describe('streak (PRD §4.3)', () => {
  const [seg, ter, qua, qui] = ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29']

  it('S1: leu seg, ter, qua; hoje é qui e ainda não leu → 3', () => {
    expect(streak([log(seg, 5), log(ter, 5), log(qua, 5)], qui).current).toBe(3)
  })

  it('S2: leu seg, pulou ter, leu qua e qui → 3 (ter perdoada)', () => {
    const s = streak([log(seg, 5), log(qua, 5), log(qui, 5)], qui)
    expect(s).toMatchObject({ current: 3, frozen: [ter], freezeUsedThisWeek: true })
  })

  it('S3: pulou ter e qua na mesma semana → quebra na qua', () => {
    const s = streak([log('2026-10-25', 5), log(seg, 5), log(qui, 5)], qui)
    expect(s).toMatchObject({ current: 1, longest: 2 })
  })

  it('S4: pulou dom e seg (semanas diferentes) → os dois perdoados', () => {
    const s = streak([log('2026-10-23', 5), log('2026-10-24', 5), log(ter, 5)], qua)
    expect(s).toMatchObject({ current: 3, frozen: ['2026-10-25', seg] })
  })

  it('S5: dia só com registro negativo não conta', () => {
    expect(streak([log(ter, 5), log(qua, -3)], qui)).toMatchObject({ current: 1, frozen: [qua] })
  })

  it('dia com +10 e −5 conta (soma das positivas ≥ 1)', () => {
    expect(streak([log(qua, 10), log(qua, -5)], qui).current).toBe(1)
  })

  it('hoje nunca gasta o congelamento', () => {
    expect(streak([log(seg, 5), log(qua, 5)], qui)).toMatchObject({ current: 2, frozen: [ter] })
    expect(streak([log(seg, 5), log(ter, 5), log(qua, 5)], qui).freezeUsedThisWeek).toBe(false)
  })

  it('sem registros → tudo zero', () => {
    expect(streak([], qui)).toEqual({ current: 0, longest: 0, frozen: [], freezeUsedThisWeek: false })
  })
})

describe('ratingAt (Avaliar, PRD §4.5)', () => {
  // 5 estrelas em 100 px: cada uma tem 20 px, a metade esquerda dá meia nota
  it('metade esquerda = meia, direita = inteira', () => {
    expect(ratingAt(65, 100)).toBe(3.5)
    expect(ratingAt(75, 100)).toBe(4)
  })

  it('fica entre 1 e 5, mesmo arrastando para fora', () => {
    expect(ratingAt(-30, 100)).toBe(1)
    expect(ratingAt(0, 100)).toBe(1)
    expect(ratingAt(130, 100)).toBe(5)
  })
})

describe('tela Hoje (SCREENS §2)', () => {
  it('semana: leu seg, pulou ter (congelado), pulou qua (faltou), hoje e o resto por vir', () => {
    const states = weekDays([log(em(-3), 5), log(em(-5), 5)], HOJE).map((d) => d.state)
    expect(states).toEqual(['read', 'frozen', 'missed', 'today', 'future', 'future', 'future'])
  })

  it('Amelie: 3+ dias sem ler vence tudo', () => {
    expect(amelieSituation([log(em(-3), 5)], HOJE, 21, [])).toEqual({ kind: 'comeback', days: 3 })
  })

  it('Amelie: depois das 20h sem ler hoje e com streak → em risco; antes das 20h → do dia', () => {
    const logs = [log(em(-2), 5), log(em(-1), 5)]
    expect(amelieSituation(logs, HOJE, 20, [])).toEqual({ kind: 'risk', days: 2 })
    expect(amelieSituation(logs, HOJE, 19, []).kind).toBe('day')
  })

  it('Amelie: meta batida só quando há prazo e não falta nada', () => {
    const feita = dailyGoal(lendo(em(9)), 300, [log(HOJE, 30)], HOJE)
    expect(amelieSituation([log(HOJE, 30)], HOJE, 21, [feita, null]).kind).toBe('goal')
    expect(amelieSituation([log(HOJE, 30)], HOJE, 21, [null]).kind).toBe('day')
  })
})

describe('estatísticas (SCREENS §8)', () => {
  it('totais do ano: releitura conta, apagado e outro ano não, correção desconta', () => {
    const readings = [
      { status: 'finished' as const, finished_on: '2026-03-01', deleted_at: null },
      { status: 'finished' as const, finished_on: '2026-09-01', deleted_at: null }, // releitura
      { status: 'finished' as const, finished_on: '2025-12-31', deleted_at: null },
      { status: 'finished' as const, finished_on: '2026-05-01', deleted_at: '2026-06-01' },
      { status: 'reading' as const, finished_on: null, deleted_at: null },
    ]
    const logs = [log('2026-01-02', 30), log('2026-01-03', -5), log('2025-12-31', 100), log('2026-02-01', 50, '2026-02-02')]
    const totals = yearTotals(readings, logs, 2026)
    expect(totals).toMatchObject({ books: 2, pages: 25, days: 1 }) // 03/01 ficou negativo: não é dia lido
    expect(totals.months).toEqual([25, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('tons nos limites 0 / 1–9 / 10–24 / 25–49 / 50+', () => {
    expect([0, 1, 9, 10, 24, 25, 49, 50].map(heatLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4])
  })

  it('calendário: semanas seg–dom cobrindo o ano, soma só páginas positivas, marca congelado', () => {
    // 2026-01-01 é quinta; a primeira coluna começa na segunda 2025-12-29
    const weeks = yearCalendar([log('2026-01-05', 12), log('2026-01-05', -4), log('2026-01-07', 3)], '2026-01-08', 2026)
    expect(weeks[0][0]).toMatchObject({ day: '2025-12-29', inYear: false })
    expect(weeks.at(-1)!.some((d) => d.day === '2026-12-31')).toBe(true)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    const days = Object.fromEntries(weeks.flat().map((d) => [d.day, d]))
    expect(days['2026-01-05']).toMatchObject({ pages: 12, level: 2 })
    expect(days['2026-01-06'].frozen).toBe(true) // 1ª falta da semana perdoada
    expect(days['2026-01-09'].future).toBe(true)
  })
})

describe('desafio do Kindle', () => {
  const log = (logged_on: string, pages: number, deleted_at: string | null = null) => ({ logged_on, pages, deleted_at })
  it('soma só os dias do período, inclusive as pontas, sem os apagados', () => {
    const logs = [log('2026-11-02', 50), log('2026-11-03', 30), log('2027-01-10', 20), log('2027-01-11', 99, 'x'), log('2027-08-29', 5), log('2027-08-30', 70)]
    expect(pagesBetween(logs, '2026-11-03', '2027-08-29')).toBe(55)
  })
  it('correção conta, mas o total não fica negativo', () => {
    expect(pagesBetween([log('2026-11-05', 10), log('2026-11-05', -4)], '2026-11-03', '2027-08-29')).toBe(6)
    expect(pagesBetween([log('2026-11-05', -4)], '2026-11-03', '2027-08-29')).toBe(0)
  })
})

describe('recuperar um dia (PRD §4.3)', () => {
  const tz = 'America/Sao_Paulo'
  // created_at ao meio-dia de Brasília do dia dado
  const log = (logged_on: string, created: string, pages = 10, deleted_at: string | null = null) => ({ logged_on, pages, deleted_at, created_at: `${created}T15:00:00Z` })
  const today = '2026-11-05' // quinta; semana começa na seg 2026-11-02

  it('lista os últimos 7 dias sem leitura, do mais recente ao mais antigo', () => {
    const logs = [log('2026-11-04', '2026-11-04'), log('2026-11-01', '2026-11-01')]
    expect(recovery(logs, today, tz)).toEqual({ used: false, days: ['2026-11-03', '2026-11-02', '2026-10-31', '2026-10-30', '2026-10-29'] })
  })
  it('recuperar um dia gasta a vez da semana em que recuperou', () => {
    const logs = [log('2026-11-03', '2026-11-04')]
    expect(recovery(logs, today, tz).used).toBe(true)
    expect(recovery(logs, '2026-11-09', tz).used).toBe(false) // segunda seguinte: volta
  })
  it('recuperação da semana passada, registro do dia e apagado não gastam', () => {
    expect(recovery([log('2026-10-30', '2026-11-01')], today, tz).used).toBe(false)
    expect(recovery([log('2026-11-04', '2026-11-04')], today, tz).used).toBe(false)
    expect(recovery([log('2026-11-03', '2026-11-04', 10, 'x')], today, tz).used).toBe(false)
  })
  it('o dia recuperado conta na streak', () => {
    const logs = [log('2026-11-02', '2026-11-02'), log('2026-11-03', '2026-11-04'), log('2026-11-04', '2026-11-04')]
    expect(streak(logs, today).current).toBe(3)
  })
})
