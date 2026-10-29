import { Search, X } from 'lucide-react'
import type { InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  label: string
  value: string
  onChange: (value: string) => void
  // botão do fim: limpa o texto (padrão) ou fecha a busca, com o próprio rótulo
  onClear?: () => void
  clearLabel?: string
  className?: string
}

/** Campo de busca em cápsula de vidro, como o do iOS 26 (Estante, Adicionar). */
export function SearchField({ label, value, onChange, onClear, clearLabel = 'Limpar busca', className = '', ...input }: Props) {
  const clear = onClear ?? (() => onChange(''))
  return (
    <label className={`glass flex h-11 min-w-0 items-center gap-2 rounded-full pr-2 pl-3.5 ${className}`}>
      <Search size={18} className="shrink-0 text-ink-2" aria-hidden />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
        {...input}
      />
      {(value || onClear) && (
        <button type="button" aria-label={clearLabel} onClick={clear} className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/15 text-ink-body">
          <X size={12} strokeWidth={3} aria-hidden />
        </button>
      )}
    </label>
  )
}
