import { useId } from 'react'

type Props<T extends string> = {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Controle segmentado do canvas: trilho surface-2 e pílula clara que desliza até a opção ativa. */
// rádios nativos escondidos: setas do teclado e leitor de tela funcionam sem código extra
export function Segmented<T extends string>({ label, options, value, onChange }: Props<T>) {
  const name = useId()
  const index = options.findIndex((o) => o.value === value)
  return (
    // div, não <fieldset>: o Safari quebra grid e filhos absolute dentro de fieldset (pílula desalinhada)
    <div role="radiogroup" aria-label={label} className="relative grid h-[42px] auto-cols-fr grid-flow-col gap-1 rounded-full bg-surface-2 p-1">
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-surface shadow-[0_2px_8px_var(--shadow-tint)] transition-transform duration-250 motion-reduce:transition-none"
        style={{ width: `calc((100% - 8px - ${options.length - 1} * 4px) / ${options.length})`, transform: `translateX(calc(${index} * (100% + 4px)))` }}
      />
      {options.map((o) => (
        <label
          key={o.value}
          className={`relative flex cursor-pointer items-center justify-center rounded-full text-sm has-focus-visible:outline-2 has-focus-visible:outline-rose-ink ${o.value === value ? 'font-bold text-ink' : 'font-medium text-ink-2'}`}
        >
          <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="sr-only" />
          {o.label}
        </label>
      ))}
    </div>
  )
}
