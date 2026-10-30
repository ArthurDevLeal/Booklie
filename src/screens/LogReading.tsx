import { useLiveQuery } from 'dexie-react-hooks'
import { Share } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { BookCover } from '../components/BookCover'
import { Celebration } from '../components/Celebration'
import { QuickAdd } from '../components/QuickAdd'
import { Button } from '../components/Button'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { coverOf } from '../lib/photos'
import { db, save, type Book, type Reading, type ReadingLog } from '../lib/db'
import { pickMessage } from '../lib/messages'
import { currentPage, dailyGoal, pagesFromInput, percent } from '../lib/reading'
import { PREF, stored } from '../lib/prefs'
import { usePanel } from '../lib/usePanel'

type Mode = 'at' | 'read'
const MODES: { value: Mode; label: string }[] = [
  { value: 'at', label: 'Estou na página' },
  { value: 'read', label: 'Li X páginas' },
]

// onFinished recebe a mensagem "Livro terminado" para o Avaliar mostrar por cima dele (o pai troca o painel para `avaliar`)
type Props = { book: Book; reading: Reading; logs: ReadingLog[]; today: string; open: boolean; onClose: () => void; onFinished: (cheer: string) => void }

/**
 * Registrar leitura (SCREENS §3, canvas "Registrar leitura"). Depois de salvar: "Terminou? 🎉" (painel `terminou`) se chegou na
 * última página, senão a comemoração se bateu a meta agora. `logs` = registros só desta leitura.
 */
export function LogReading({ book, reading, logs, today, open, onClose, onFinished }: Props) {
  const panel = usePanel()
  // no Hoje há um Registrar por livro: o `livro` do endereço diz de qual é o "Terminou?"
  const livro = panel.param('livro')
  const asking = panel.panel === 'terminou' && (!livro || livro === book.id)
  const [cheer, setCheer] = useState<string | null>(null)
  const nickname = useLiveQuery(() => db.profiles.toCollection().first(), [])?.nickname ?? 'Poquela'
  const page = currentPage(book.page_count, logs)
  const goal = dailyGoal(reading, book.page_count, logs, today)
  const endCheer = useCallback(() => setCheer(null), [])
  const [saved, setSaved] = useState(false)
  const endSaved = useCallback(() => setSaved(false), [])

  async function submit(pages: number) {
    await save('reading_logs', {
      id: crypto.randomUUID(),
      user_id: reading.user_id,
      reading_id: reading.id,
      logged_on: today,
      pages,
      created_at: new Date().toISOString(),
      deleted_at: null,
    })
    // troca o Registrar pelo "Terminou?" no mesmo lugar do histórico
    if (page + pages === book.page_count) return panel.open('terminou', { params: livro ? { livro } : undefined })
    onClose()
    setSaved(true)
    // a meta é a do início do dia (PRD §4.2): bateu agora se o que faltava cabe nesse registro
    if (goal && goal.left > 0 && pages >= goal.left) setCheer(pickMessage('goal', { nome: nickname }))
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={book.title}
        subtitle={`Você está na página ${page} de ${book.page_count}`}
        cover={<BookCover title={book.title} url={coverOf(book)} color={book.spine_color} className="w-10 shrink-0 rounded-[6px]" />}
      >
        {/* o Sheet monta o conteúdo só aberto: cada abertura começa vazia e com o foco no campo */}
        <LogForm page={page} pageCount={book.page_count} goalLeft={goal?.left ?? 0} onSave={submit} />
      </Sheet>

      <Sheet open={asking} onClose={panel.close} title="Terminou? 🎉">
        <p className="text-[15px] text-ink-body">Você chegou na última página de {book.title}.</p>
        <Button
          className="mt-5"
          onClick={async () => {
            await save('readings', { ...reading, status: 'finished', finished_on: today })
            onFinished(pickMessage('finished', { nome: nickname, livro: book.title }))
          }}
        >
          Sim, terminei!
        </Button>
        <Button variant="text" onClick={panel.close} className="mt-3">
          Ainda não
        </Button>
      </Sheet>

      {cheer && <Celebration message={cheer} onDone={endCheer} />}
      {saved && (
        <SavedToast
          onDone={endSaved}
          onShare={() => {
            setSaved(false)
            panel.open('compartilhar', { params: { livro: book.id } })
          }}
        />
      )}
    </>
  )
}

/** Depois de salvar: aviso de vidro embaixo com o atalho para compartilhar a leitura (some em 6 s). */
function SavedToast({ onDone, onShare }: { onDone: () => void; onShare: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 6000)
    return () => clearTimeout(timer)
  }, [onDone])
  return (
    <div
      role="status"
      className="glass fixed inset-x-5 bottom-[calc(env(safe-area-inset-bottom)+96px)] z-30 flex animate-[toast-in_350ms_cubic-bezier(0.32,0.72,0,1)] items-center gap-3 rounded-full py-1.5 pr-1.5 pl-5 motion-reduce:animate-none"
    >
      <p className="flex-1 text-[15px] font-semibold">Leitura salva</p>
      <button type="button" onClick={onShare} className="press flex h-11 items-center gap-2 rounded-full bg-rose px-4 text-[15px] font-bold text-rose-ink-strong">
        <Share size={18} aria-hidden />
        Compartilhar
      </button>
    </div>
  )
}

type FormProps = { page: number; pageCount: number; goalLeft: number; onSave: (pages: number) => Promise<void> }

function LogForm({ page, pageCount, goalLeft, onSave }: FormProps) {
  const [mode, setMode] = useState<Mode>(() => stored<Mode>(PREF.logMode, 'at'))
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const result = value ? pagesFromInput(mode, Number(value), page, pageCount) : null
  const target = mode === 'at' ? Number(value) : page + Number(value)
  const oldPct = percent(page, pageCount)
  const newPct = result ? percent(result.page, pageCount) : oldPct

  const [hint, hintColor] = !value
    ? ['Digite um número', 'text-ink-2']
    : !result
      ? [target > pageCount ? `O livro tem ${pageCount} páginas` : 'Nada mudou ainda', 'text-amber-ink']
      : result.page === pageCount
        ? ['Última página! Terminou o livro?', 'text-accent']
        : result.pages < 0
          ? [`Voltar para a página ${result.page}?`, 'text-amber-ink']
          : goalLeft > 0 && result.pages >= goalLeft
            ? ['Com isso você bate a meta de hoje!', 'text-green-ink']
            : goalLeft > 0
              ? [`Faltam ${goalLeft - result.pages} para a meta de hoje`, 'text-ink-2']
              : ['', '']

  return (
    <form
      className="flex flex-col gap-[18px]"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!result || saving) return
        // página menor é uma correção válida, mas pede confirmação (PRD §4.1)
        if (result.pages < 0 && !confirm(`Voltar para a página ${result.page}?`)) return
        setSaving(true)
        setFailed(false)
        try {
          await onSave(result.pages)
        } catch {
          setSaving(false) // sem isso o Salvar fica morto até reabrir o sheet
          setFailed(true)
        }
      }}
    >
      <Segmented label="Como registrar" options={MODES} value={mode} onChange={setMode} />

      <div className="flex flex-col items-center gap-2">
        <label htmlFor="log-value" className="text-[15px] text-ink-2">
          {mode === 'at' ? 'Em que página você está?' : 'Quantas páginas você leu?'}
        </label>
        <input
          id="log-value"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 5))}
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={!!value && !result}
          aria-describedby="log-hint"
          className="h-24 w-full rounded-lg border border-separator bg-surface text-center font-display text-[56px] font-bold tabular-nums caret-accent outline-none"
        />
        {/* sem foco automático: os atalhos resolvem sem abrir o teclado ("estou na página" parte da página atual) */}
        <QuickAdd
          label={mode === 'at' ? 'Avançar páginas' : 'Somar páginas'}
          steps={[5, 10, 25, 50]}
          onAdd={(n) => setValue((v) => String(Math.min(99999, (v ? Number(v) : mode === 'at' ? page : 0) + n)))}
        />
      </div>

      <div className="flex flex-col gap-3 rounded-[20px] bg-bg p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] text-ink-body tabular-nums">
            {result ? `Página ${page} para ${result.page}, ${result.pages > 0 ? '+' : ''}${result.pages}` : `Página ${page}`}
          </span>
          <span className="font-display text-[30px] font-bold text-accent tabular-nums">{newPct}%</span>
        </div>
        {/* o que já estava lido em rosa antigo, o que esse registro soma em pastel por baixo */}
        <div aria-hidden className="relative h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="absolute inset-y-0 left-0 bg-rose" style={{ width: `${newPct}%` }} />
          <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${Math.min(oldPct, newPct)}%` }} />
        </div>
        <p id="log-hint" aria-live="polite" className={`min-h-5 text-sm font-semibold ${hintColor}`}>
          {hint}
        </p>
      </div>

      {failed && (
        <p role="alert" className="text-[15px] text-rose-ink">
          Não consegui salvar. Tente de novo.
        </p>
      )}

      <Button type="submit" disabled={!result || saving}>
        Salvar
      </Button>
    </form>
  )
}
