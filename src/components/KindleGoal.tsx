import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { diffDays } from '../lib/day'
import { formatPoints as fmt } from '../lib/points'
import { pagesBetween } from '../lib/reading'
import { loadActivity, type ShopMe } from '../lib/shop'
import { useToday } from '../lib/useToday'
import { WineField } from './WineField'

// O desafio que o Arthur prometeu: 10 mil páginas de 3/nov/2026 até 29/ago/2027 valem um Kindle.
const GOAL = 10_000
const FROM = '2026-11-03'
const UNTIL = '2027-08-29'
// shortcut: fim do dia 29 no horário de Brasília fixo; trocar se ela mudar de fuso
const DEADLINE = Date.parse('2027-08-30T00:00:00-03:00')

const pad = (n: number) => String(n).padStart(2, '0')

/** Segundos até o prazo, atualizados a cada segundo. */
function useCountdown() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return Math.max(0, Math.floor((DEADLINE - now) / 1000))
}

/** As páginas dela no período: ela conta pelo aparelho (offline); o Arthur pergunta ao servidor (só com internet). */
function usePagesRead(me: ShopMe) {
  const shop = me.shop!
  const mine = useLiveQuery(() => db.reading_logs.where('logged_on').between(FROM, UNTIL, true, true).toArray(), [])
  const [hers, setHers] = useState<number>()
  const today = useToday()
  useEffect(() => {
    if (shop.role !== 'manager') return
    loadActivity(shop.id, diffDays(today, FROM) + 2)
      .then((rows) => setHers(pagesBetween(rows.filter((r) => r.kind === 'pages').map((r) => ({ logged_on: r.day, pages: r.pages ?? 0, deleted_at: null })), FROM, UNTIL)))
      .catch(() => {})
  }, [shop.id, shop.role, today])
  return shop.role === 'manager' ? hers : mine && pagesBetween(mine, FROM, UNTIL)
}

/** Cartão do desafio do Kindle no Hoje, acima da semana: páginas, barra e contagem regressiva. Só para os dois da lojinha. */
export function KindleGoal({ me }: { me?: ShopMe }) {
  return me?.shop ? <KindleCard me={me} /> : null
}

function KindleCard({ me }: { me: ShopMe }) {
  const today = useToday()
  const left = useCountdown()
  const read = usePagesRead(me) ?? 0
  const hers = me.shop!.role === 'manager'
  const done = read >= GOAL
  const pct = Math.min(100, (read * 100) / GOAL)
  const missing = GOAL - read
  const daysLeft = diffDays(UNTIL, today) + 1
  const units = [
    { value: Math.floor(left / 86_400), label: 'dias' },
    { value: Math.floor(left / 3600) % 24, label: 'horas' },
    { value: Math.floor(left / 60) % 60, label: 'min' },
    { value: left % 60, label: 'seg' },
  ]

  return (
    <section aria-label="Desafio do Kindle" className="relative overflow-hidden rounded-[26px] text-on-wine shadow-[0_18px_40px_var(--shadow-wine)]">
      <WineField className="absolute inset-0" />
      <div aria-hidden className="absolute inset-0 bg-linear-to-br from-on-wine/12 via-transparent to-ink-dark/40" />
      <div className="relative flex flex-col gap-5 p-5">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[28px] leading-[1.05] font-extrabold tracking-[-0.6px]">{done ? (hers ? 'Ela ganhou o Kindle!' : 'O Kindle é seu!') : hers ? `Kindle de ${me.shop!.customer_name}` : 'Ganhe um Kindle'}</h2>
            <p className="mt-2 text-[15px] leading-snug text-on-wine/85">
              {done
                ? `${hers ? 'Ela leu' : 'Você leu'} ${fmt(GOAL)} páginas. Desafio cumprido!`
                : hers
                  ? `Se ela ler ${fmt(GOAL)} páginas até 29 de agosto de 2027, o Kindle é dela.`
                  : `Leia ${fmt(GOAL)} páginas até 29 de agosto de 2027 e ele é todo seu.`}
            </p>
          </div>
          <div className="w-28 shrink-0 rotate-3 rounded-[18px] bg-on-dark p-1.5 shadow-[0_12px_28px_var(--shadow-dark)]">
            <img src="/kindle.png" alt="Kindle" className="aspect-square w-full rounded-[12px] object-contain" />
          </div>
        </div>

        <div>
          <p className="flex items-baseline gap-2">
            <span className="font-display text-[44px] leading-none font-extrabold tracking-[-1.5px] tabular-nums">{fmt(read)}</span>
            <span className="text-[15px] font-semibold text-on-wine/75">de {fmt(GOAL)} páginas</span>
          </p>
          <div
            role="progressbar"
            aria-label="Páginas do desafio"
            aria-valuemin={0}
            aria-valuemax={GOAL}
            aria-valuenow={Math.min(read, GOAL)}
            className="mt-3 h-3 overflow-hidden rounded-full bg-on-wine/20"
          >
            <div className="h-full rounded-full bg-bow transition-[width] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm font-semibold text-on-wine/80">
            {done
              ? hers
                ? 'Hora de entregar o presente 🎁'
                : 'Agora é só cobrar o Arthur 🎁'
              : left === 0
                ? `O prazo acabou com ${fmt(read)} páginas.`
                : `${Math.floor(pct)}% · faltam ${fmt(missing)} páginas, umas ${fmt(Math.ceil(missing / Math.max(daysLeft, 1)))} por dia`}
          </p>
        </div>

        {!done && left > 0 && (
          <div role="timer" aria-label={`Faltam ${units[0].value} dias`} className="grid grid-cols-4 gap-2">
            {units.map((u, i) => (
              <div key={u.label} className="flex flex-col items-center rounded-[16px] bg-ink-dark/30 py-2.5">
                <span className="font-display text-[26px] leading-none font-extrabold tabular-nums">{i === 0 ? u.value : pad(u.value)}</span>
                <span className="mt-1 text-xs font-semibold text-on-wine/70">{u.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
