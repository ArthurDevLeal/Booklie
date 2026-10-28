/** Barra de progresso do canvas: trilho surface-2, preenchimento accent. Decorativa: a % vem escrita ao lado. */
export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div aria-hidden className={`h-1.5 overflow-hidden rounded-full bg-surface-2 ${className}`}>
      <div className="h-full rounded-full bg-accent transition-[width] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${value}%` }} />
    </div>
  )
}
