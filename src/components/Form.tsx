import { X } from 'lucide-react'
import { createContext, useContext, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { formatDay } from '../lib/day'

/*
 * Formulário do canvas como compound component (importe com `import * as Form`):
 *   <Form.Group>
 *     <Form.Row label="Título"><Form.Input value={...} onChange={...} /></Form.Row>
 *     <Form.Row label="Fuso"><Form.Select>...</Form.Select></Form.Row>
 *   </Form.Group>
 * A Row cria o id e liga o rótulo ao controle de dentro dela, então ninguém repete ids.
 */
const RowId = createContext<string | undefined>(undefined)

/** Card com linhas de 50 px separadas por linha fina. Dentro de um sheet (que já é surface), use `bg-bg`. */
export function Group({ children, className = 'bg-surface' }: { children: ReactNode; className?: string }) {
  return <div className={`divide-y divide-separator rounded-[20px] px-4 shadow-[0_1px_0_var(--separator)] ${className}`}>{children}</div>
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  return (
    <RowId.Provider value={id}>
      <div className="flex h-[50px] items-center gap-3 text-base">
        <label htmlFor={id} className="min-w-[72px] shrink-0 text-[15px] text-ink-2">
          {label}
        </label>
        {children}
      </div>
    </RowId.Provider>
  )
}

/** Campo de texto sem borda que ocupa o resto da linha. */
export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input id={useContext(RowId)} className={`min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-2 ${className}`} {...props} />
}

/** Select nativo (no iPhone abre a roda do sistema), alinhado à direita. */
export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select id={useContext(RowId)} className={`min-w-0 flex-1 appearance-none bg-transparent text-right text-ink-body outline-none ${className}`} {...props} />
}

type SwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> & { onChange: (checked: boolean) => void }

/** Interruptor estilo iOS: checkbox nativo com role="switch" (teclado e leitor de tela de graça). */
export function Switch({ onChange, className = '', ...props }: SwitchProps) {
  return (
    <input
      type="checkbox"
      role="switch"
      id={useContext(RowId)}
      onChange={(e) => onChange(e.target.checked)}
      className={`relative ml-auto h-[31px] w-[51px] shrink-0 cursor-pointer appearance-none rounded-full bg-surface-2 transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-[27px] before:rounded-full before:bg-surface before:shadow-[0_2px_6px_var(--shadow-tint)] before:transition-transform checked:bg-accent checked:before:translate-x-5 motion-reduce:transition-none motion-reduce:before:transition-none ${className}`}
      {...props}
    />
  )
}

type DateProps = { value: string; onChange: (v: string) => void; min?: string; max?: string; placeholder?: string; highlight?: boolean; clearLabel?: string }

// Chip com a data por extenso; o <input type="date"> invisível por cima abre o seletor nativo do iPhone
// o seletor de data do iPhone não tem um "limpar" confiável: por isso o botão clearLabel
export function DateInput({ value, onChange, min, max, placeholder, highlight, clearLabel }: DateProps) {
  return (
    <span className="ml-auto flex items-center gap-1">
      <span className={`relative flex h-8 items-center rounded-[10px] px-3 text-[15px] ${highlight && value ? 'bg-rose font-bold text-rose-ink-strong' : 'bg-surface-2'}`}>
        {value ? formatDay(value) : placeholder}
        {/* 16 px: abaixo disso o iPhone dá zoom ao focar */}
        <input id={useContext(RowId)} type="date" value={value} min={min} max={max} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 text-base opacity-0" />
      </span>
      {clearLabel && value && (
        <button type="button" aria-label={clearLabel} onClick={() => onChange('')} className="flex size-8 items-center justify-center rounded-full text-ink-2">
          <X size={16} aria-hidden />
        </button>
      )}
    </span>
  )
}

/** Texto longo fora do Group: rótulo em cima, card embaixo. */
export function TextArea({ label, className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[15px] text-ink-2">{label}</span>
      <textarea className={`rounded-[20px] bg-surface p-4 text-base leading-relaxed text-ink-body outline-none ${className}`} {...props} />
    </label>
  )
}

// Form.Date (DateInput aqui dentro para não sombrear o Date global)
export { DateInput as Date }
