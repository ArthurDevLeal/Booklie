import { useId } from 'react'

type Props<T extends string> = {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  // letra menor quando são 4 opções compridas (status da leitura)
  small?: boolean
}

/** Controle segmentado do canvas: trilho surface-2 e pílula clara que desliza até a opção ativa. */
// rádios nativos escondidos: setas do teclado e leitor de tela funcionam sem código extra
export function Segmented<T extends string>({ label, options, value, onChange, small }: Props<T>) {
  const name = useId()
  const index = options.findIndex((o) => o.value === value)
  return (
    // div + flex, não <fieldset> nem grid: no Safari e no Chrome do Android a altura das linhas do grid não esticava (pílula pela metade)
    <div role="radiogroup" aria-label={label} className="relative flex h-[42px] items-stretch gap-1 rounded-full bg-surface-2 p-1">
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 rounded-full bg-surface shadow-[0_2px_8px_var(--shadow-tint)] transition-transform duration-250 motion-reduce:transition-none"
        style={{ width: `calc((100% - 8px - ${options.length - 1} * 4px) / ${options.length})`, transform: `translateX(calc(${index} * (100% + 4px)))` }}
      />
      {options.map((o) => (
        <label
          key={o.value}
          className={`relative flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full whitespace-nowrap ${small ? 'text-[13px]' : 'text-sm'} has-focus-visible:outline-2 has-focus-visible:outline-rose-ink ${o.value === value ? 'font-bold text-ink' : 'font-medium text-ink-2'}`}
        >
          <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="sr-only" />
          {o.label}
        </label>
      ))}
    </div>
  )
}
