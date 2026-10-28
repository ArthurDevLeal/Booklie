import { useEffect } from 'react'

/** Comemoração (DESIGN §6): ~24 pedaços de confete rosa/dourado em 1,2 s + banner de vidro com a mensagem. */
export function Celebration({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 4000)
    return () => clearTimeout(timer)
  }, [onDone])

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={`absolute top-0 h-3 w-2 rounded-[2px] opacity-0 animate-[confetti_1.2s_ease-in] motion-reduce:hidden ${i % 2 ? 'bg-amber' : 'bg-rose-ink'}`}
          // espalhamento fixo por índice: parece aleatório e não muda a cada render
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 70}ms`, '--drift': `${((i * 53) % 120) - 60}px` } as React.CSSProperties}
        />
      ))}
      <p
        role="status"
        className="glass absolute inset-x-5 top-[calc(env(safe-area-inset-top)+16px)] animate-[banner-in_350ms_cubic-bezier(0.32,0.72,0,1)] rounded-lg px-4 py-3.5 text-center font-display text-[17px] font-bold motion-reduce:animate-none"
      >
        {message}
      </p>
    </div>
  )
}
