/** Botões grandes de atalho (+5, +10, +25...) para mudar um número sem abrir o teclado. Negativo vira "−5". */
export function QuickAdd({ steps, onAdd, label }: { steps: number[]; onAdd: (n: number) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="grid w-full gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onAdd(n)}
          className="h-12 rounded-full bg-bg font-display text-lg font-bold tabular-nums text-ink transition-transform duration-150 active:scale-95 motion-reduce:transition-none"
        >
          {n > 0 ? '+' : '−'}
          {Math.abs(n)}
        </button>
      ))}
    </div>
  )
}
