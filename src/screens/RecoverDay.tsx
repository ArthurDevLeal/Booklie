import { useState } from 'react'
import { Button } from '../components/Button'
import { QuickAdd } from '../components/QuickAdd'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { addLog } from '../lib/db'
import { addDays, formatDay } from '../lib/day'
import { currentPage } from '../lib/reading'
import type { ShelfItem } from '../lib/shelf'

type Mode = 'add' | 'mark'
const MODES: { value: Mode; label: string }[] = [
  { value: 'add', label: 'Somar páginas' },
  { value: 'mark', label: 'Já somei depois' },
]
const WEEKDAY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

const dayLabel = (day: string, today: string) =>
  day === addDays(today, -1) ? 'Ontem' : `${WEEKDAY[new Date(`${day}T12:00:00Z`).getUTCDay()]}, ${formatDay(day)}`

type Props = { items: ShelfItem[]; days: string[]; today: string; open: boolean; onClose: () => void }

/**
 * Recuperar um dia (painel `recuperar`, PRD §4.3): ela leu e esqueceu de registrar. Escolhe o dia e o livro e soma as páginas
 * naquele dia; se as páginas já entraram num registro depois, "Já somei depois" só devolve o foguinho (+1 e −1 no dia: o livro não muda).
 */
export function RecoverDay({ items, days, today, open, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Recuperar um dia" subtitle="Leu e esqueceu de registrar? Vale um dia por semana.">
      {open && days.length > 0 && <RecoverForm items={items} days={days} today={today} onDone={onClose} />}
    </Sheet>
  )
}

function RecoverForm({ items, days, today, onDone }: { items: ShelfItem[]; days: string[]; today: string; onDone: () => void }) {
  const [day, setDay] = useState(days[0])
  const [bookId, setBookId] = useState(items[0].book.id)
  const [mode, setMode] = useState<Mode>('add')
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const item = items.find((i) => i.book.id === bookId) ?? items[0]
  const room = item.book.page_count - currentPage(item.book.page_count, item.logs)
  const pages = Number(value)
  const ok = mode === 'mark' || (pages >= 1 && pages <= room)

  async function save() {
    if (!ok || saving) return
    setSaving(true)
    setFailed(false)
    try {
      if (mode === 'add') await addLog(item.reading, pages, day)
      else {
        await addLog(item.reading, 1, day)
        await addLog(item.reading, -1, day)
      }
      onDone()
    } catch {
      setSaving(false)
      setFailed(true)
    }
  }

  const chip = (active: boolean) => `h-10 shrink-0 rounded-full px-4 text-[15px] font-semibold ${active ? 'bg-wine text-on-wine' : 'bg-bg text-ink-body'}`

  return (
    <div className="flex flex-col gap-[18px]">
      <div role="group" aria-label="Qual dia" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
        {days.map((d) => (
          <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)} className={chip(d === day)}>
            {dayLabel(d, today)}
          </button>
        ))}
      </div>

      {items.length > 1 && (
        <div role="group" aria-label="Qual livro" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          {items.map((i) => (
            <button key={i.book.id} type="button" aria-pressed={i.book.id === bookId} onClick={() => setBookId(i.book.id)} className={`${chip(i.book.id === bookId)} max-w-56 truncate`}>
              {i.book.title}
            </button>
          ))}
        </div>
      )}

      <Segmented label="O que fazer com as páginas" options={MODES} value={mode} onChange={setMode} />

      {mode === 'add' ? (
        <div className="flex flex-col items-center gap-2">
          <label htmlFor="recover-value" className="text-[15px] text-ink-2">
            Quantas páginas você leu{items.length > 1 ? ` de ${item.book.title}` : ''}?
          </label>
          <input
            id="recover-value"
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 5))}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!value && !ok}
            aria-describedby="recover-hint"
            className="h-24 w-full rounded-[24px] bg-bg text-center font-display text-[64px] font-extrabold tracking-[-2px] tabular-nums caret-accent ring-2 ring-transparent outline-none transition-shadow focus:ring-accent"
          />
          <QuickAdd label="Somar páginas" steps={[5, 10, 25, 50]} onAdd={(n) => setValue((v) => String(Math.min(99999, Number(v || 0) + n)))} />
          <p id="recover-hint" aria-live="polite" className={`min-h-5 text-sm font-semibold ${value && !ok ? 'text-amber-ink' : 'text-ink-2'}`}>
            {value && !ok ? (room > 0 ? `Faltam só ${room} páginas nesse livro` : 'Esse livro já está na última página') : 'As páginas entram no livro e no dia escolhido.'}
          </p>
        </div>
      ) : (
        <p className="rounded-[20px] bg-bg p-4 text-[15px] leading-snug text-ink-body">
          As páginas desse dia já entraram num registro depois. O livro fica como está, só o foguinho do dia volta.
        </p>
      )}

      {failed && (
        <p role="alert" className="text-[15px] text-rose-ink">
          Não consegui salvar. Tente de novo.
        </p>
      )}

      <Button onClick={() => void save()} disabled={!ok || saving}>
        Recuperar {dayLabel(day, today).toLowerCase()}
      </Button>
    </div>
  )
}
