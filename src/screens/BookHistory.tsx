import { Pencil } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { Button } from '../components/Button'
import { QuickAdd } from '../components/QuickAdd'
import { Sheet } from '../components/Sheet'
import { Stars } from '../components/Stars'
import { formatDay } from '../lib/day'
import { remove, save, type ReadingLog } from '../lib/db'
import { byTime } from '../lib/shelf'
import { usePanel } from '../lib/usePanel'
import type { BookData } from './BookDetail'

const month = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
const at = (day: string) => Date.parse(`${day}T00:00:00Z`)
const longDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** Aba Histórico (SCREENS §6.4, canvas "Detalhe · histórico"): registros da leitura atual + leituras anteriores. */
export function BookHistory({ data: { book, readings, logs }, today }: { data: BookData; today: string }) {
  const panel = usePanel()
  const [reading, ...previous] = readings
  const own = logs.filter((l) => l.reading_id === reading.id)
  // painel `registro&registro={id}`
  const editing = panel.panel === 'registro' ? own.find((l) => l.id === panel.param('registro')) : undefined

  // página em que ela estava depois de cada registro, na ordem em que aconteceram
  const pageAfter = new Map<string, number>()
  let total = 0
  for (const l of [...own].sort((a, b) => a.logged_on.localeCompare(b.logged_on) || byTime(a.created_at, b.created_at))) {
    total += l.pages
    pageAfter.set(l.id, Math.min(Math.max(total, 0), book.page_count))
  }
  const newestFirst = [...own].sort((a, b) => b.logged_on.localeCompare(a.logged_on) || byTime(b.created_at, a.created_at))

  return (
    <>
      <ol aria-label="Registros de leitura">
        {newestFirst.map((l) => (
          <Milestone key={l.id} day={l.logged_on} ring={l.logged_on === today ? 'border-accent' : 'border-rose'}>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold">{l.pages > 0 ? `+${l.pages} páginas` : `${l.pages} páginas`}</p>
              <p className="text-sm text-ink-2">
                {l.logged_on === today ? 'Hoje, ' : ''}
                {l.pages > 0 ? 'chegou' : 'voltou'} na página {pageAfter.get(l.id)}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Editar registro de ${formatDay(l.logged_on)}`}
              onClick={() => panel.open('registro', { params: { registro: l.id } })}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink-2"
            >
              <Pencil size={16} aria-hidden />
            </button>
          </Milestone>
        ))}
        {reading.started_on && (
          <Milestone day={reading.started_on} dot="bg-accent" card="bg-amber-soft" last>
            <div>
              <p className="font-display text-lg font-bold">{reading.reading_number >= 2 ? `Começou a ${reading.reading_number}ª leitura` : 'Começou a ler'}</p>
              <p className="text-sm text-ink-2">{reading.target_end_on ? `Prazo escolhido: ${formatDay(reading.target_end_on)}` : 'Sem prazo'}</p>
            </div>
          </Milestone>
        )}
      </ol>

      {!own.length && !reading.started_on && <p className="text-[15px] text-ink-2">Nenhum registro de leitura ainda.</p>}

      {previous.length > 0 && (
        <ol aria-label="Leituras anteriores" className="mt-2 flex flex-col gap-2.5">
          {previous.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 rounded-[18px] bg-surface px-3.5 py-3 shadow-[0_8px_24px_var(--shadow-tint)]">
              <p className="font-display text-base font-bold">
                {r.reading_number}ª leitura
                {r.status === 'finished' && r.finished_on ? `, terminada em ${longDate.format(at(r.finished_on)).replaceAll('.', '')}` : r.status === 'abandoned' ? ', abandonada' : ''}
              </p>
              {r.rating != null && <Stars rating={r.rating} />}
              {r.review && <p className="font-display text-sm leading-snug text-ink-body">{r.review}</p>}
            </li>
          ))}
        </ol>
      )}

      <AnimatePresence>{editing && <EditLog key={editing.id} log={editing} logs={own} pageCount={book.page_count} onClose={panel.close} />}</AnimatePresence>
    </>
  )
}

type MilestoneProps = { day: string; ring?: string; dot?: string; card?: string; last?: boolean; children: React.ReactNode }

// trilho da timeline: dia à esquerda, marco no trilho, card à direita
function Milestone({ day, ring = 'border-rose', dot = 'bg-surface', card = 'bg-surface', last, children }: MilestoneProps) {
  return (
    <li className="grid grid-cols-[22px_44px_minmax(0,1fr)] gap-x-2.5">
      <div aria-hidden className="relative flex justify-center">
        <span className={`absolute top-0 w-0.5 bg-rose ${last ? 'h-1/2' : 'bottom-0'}`} />
        <span className={`relative mt-[22px] size-4 rounded-full border-4 ${ring} ${dot}`} />
      </div>
      <div className="flex flex-col items-center pt-3.5">
        <span className="font-display text-[22px] leading-none font-bold">{day.slice(8)}</span>
        <span className="text-xs text-ink-2">{month.format(at(day)).replace('.', '')}</span>
      </div>
      <div className={`mb-2.5 flex items-center gap-2.5 rounded-[18px] px-3.5 py-3 shadow-[0_8px_24px_var(--shadow-tint)] ${card}`}>{children}</div>
    </li>
  )
}

/** Editar ou apagar um registro. A página final continua entre 0 e o total do livro (PRD §4.1). */
function EditLog({ log, logs, pageCount, onClose }: { log: ReadingLog; logs: ReadingLog[]; pageCount: number; onClose: () => void }) {
  const [value, setValue] = useState(String(log.pages))
  const pages = Number(value)
  const others = logs.reduce((sum, l) => (l.id === log.id ? sum : sum + l.pages), 0)
  const final = others + pages
  const valid = Number.isInteger(pages) && pages !== 0 && final >= 0 && final <= pageCount

  return (
    <Sheet open onClose={onClose} title={`Registro de ${formatDay(log.logged_on)}`}>
      <label htmlFor="log-pages" className="text-[15px] text-ink-2">
        Páginas lidas nesse dia
      </label>
      <input
        id="log-pages"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^\d-]/g, ''))}
        inputMode="numeric"
        aria-invalid={!valid}
        aria-describedby="log-hint"
        className="mt-1 mb-3 h-16 w-full rounded-lg bg-bg px-4 font-display text-[40px] font-bold tabular-nums outline-none"
      />
      <QuickAdd label="Ajustar páginas" steps={[-5, 5, 10, 25]} onAdd={(n) => setValue((v) => String((Number(v) || 0) + n))} />
      <p id="log-hint" className="mt-2 text-sm text-ink-2">
        {valid ? `Fica na página ${final} de ${pageCount}.` : 'Use um número diferente de zero que não passe do total do livro.'}
      </p>
      <Button
        className="mt-5"
        disabled={!valid}
        onClick={async () => {
          await save('reading_logs', { ...log, pages })
          onClose()
        }}
      >
        Salvar
      </Button>
      <Button
        variant="text"
        // sem esse registro a página tem que continuar entre 0 e o total (PRD §4.1)
        disabled={others < 0 || others > pageCount}
        onClick={async () => {
          if (!confirm('Apagar esse registro?')) return
          await remove('reading_logs', log.id)
          onClose()
        }}
        className="mt-3"
      >
        Apagar registro
      </Button>
    </Sheet>
  )
}
