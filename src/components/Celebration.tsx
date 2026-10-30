import { useEffect, useRef } from 'react'
import { PREF, stored } from '../lib/prefs'
import { Amelie } from './Amelie'

/**
 * Comemoração (DESIGN §6): ~24 pedaços de confete rosa/dourado em 1,2 s + banner de vidro com a Amelie e a mensagem.
 * É um popover: entra na camada de cima (top layer) e fica por cima até de um sheet aberto, como no canvas "Avaliar".
 */
export function Celebration({ message, onDone }: { message: string; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // sem suporte a popover (iOS < 17) o atributo é ignorado e o div aparece normal, por baixo do sheet
    ref.current?.showPopover?.()
    const timer = setTimeout(onDone, 4000)
    return () => clearTimeout(timer)
  }, [onDone])

  return (
    <div
      ref={ref}
      popover="manual"
      className="pointer-events-none fixed inset-0 z-50 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-transparent p-0"
    >
      {stored(PREF.confetti, true) && Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={`absolute top-0 h-3 w-2 rounded-[2px] opacity-0 animate-[confetti_1.2s_ease-in] motion-reduce:hidden ${i % 2 ? 'bg-amber' : 'bg-rose-ink'}`}
          // espalhamento fixo por índice: parece aleatório e não muda a cada render
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 70}ms`, '--drift': `${((i * 53) % 120) - 60}px` } as React.CSSProperties}
        />
      ))}
      <div
        role="status"
        className="glass absolute inset-x-5 top-[calc(env(safe-area-inset-top)+16px)] flex animate-[banner-in_350ms_cubic-bezier(0.32,0.72,0,1)] items-center gap-3 rounded-lg p-3.5 motion-reduce:animate-none"
      >
        <Amelie className="size-[54px] shrink-0" />
        <p className="font-display text-[17px] leading-snug font-bold">{message}</p>
      </div>
    </div>
  )
}
