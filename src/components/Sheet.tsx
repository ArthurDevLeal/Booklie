import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

type Props = { open: boolean; onClose: () => void; title: string; subtitle?: string; cover?: ReactNode; children: ReactNode }

/**
 * Painel de vidro que sobe de baixo (DESIGN §5). <dialog> nativo: foco preso, Esc fecha, fica por cima de tudo.
 * Fecha tocando fora ou arrastando a alça para baixo.
 */
export function Sheet({ open, onClose, title, subtitle, cover, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const startY = useRef<number | null>(null)
  const [drag, setDrag] = useState(0)

  useEffect(() => {
    const dialog = ref.current!
    if (open && !dialog.open) {
      dialog.showModal()
      // o showModal() leva o foco para o primeiro controle; o autoFocus do React já rodou antes dele
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // fechar por dentro (Esc, toque fora) avisa o pai; fechar pelo pai (open=false) não avisa de novo
      onClose={() => open && onClose()}
      // toque no fundo escurecido: o alvo é o próprio <dialog> (o conteúdo fica num div dentro)
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="glass fixed inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-xl border-b-0 p-0 text-ink backdrop:bg-[rgb(0_0_0/0.4)] open:animate-[sheet-up_350ms_cubic-bezier(0.32,0.72,0,1)] motion-reduce:animate-none"
      style={drag ? { transform: `translateY(${drag}px)` } : undefined}
    >
      <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
        <div
          aria-hidden
          className="flex touch-none justify-center pt-2 pb-3"
          onPointerDown={(e) => {
            startY.current = e.clientY
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => startY.current !== null && setDrag(Math.max(0, e.clientY - startY.current))}
          onPointerUp={() => {
            if (drag > 100) onClose()
            startY.current = null
            setDrag(0)
          }}
          // gesto do sistema (Central de Controle, borda) interrompe o toque: o sheet volta para o lugar
          onPointerCancel={() => {
            startY.current = null
            setDrag(0)
          }}
        >
          <span className="h-[5px] w-9 rounded-full bg-separator" />
        </div>
        <div className="mb-4 flex items-center gap-3">
          {cover}
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-xl font-bold">
              {title}
            </h2>
            {subtitle && <p className="text-sm text-ink-2">{subtitle}</p>}
          </div>
        </div>
        {children}
      </div>
    </dialog>
  )
}
