import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

type Props = { open: boolean; onClose: () => void; title: string; subtitle?: string; cover?: ReactNode; children: ReactNode }

const SPRING = { type: 'spring', bounce: 0, visualDuration: 0.35 } as const

/**
 * Painel de vidro que sobe de baixo (DESIGN §5). <dialog> nativo: foco preso, Esc fecha, fica por cima de tudo.
 * Fecha tocando fora ou arrastando a alça para baixo; sai descendo (também quando o pai o desmonta, via `propagate`).
 */
export function Sheet({ open, ...props }: Props) {
  return <AnimatePresence propagate>{open && <Panel key="sheet" {...props} />}</AnimatePresence>
}

function Panel({ onClose, title, subtitle, cover, children }: Omit<Props, 'open'>) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const drag = useDragControls()

  // antes da pintura: o primeiro quadro já mostra o painel lá embaixo, pronto para subir
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // o showModal() leva o foco para o primeiro controle; o autoFocus do React já rodou antes dele
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Esc: quem fecha é o pai, para a saída animar (o fechamento nativo some na hora)
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
    >
      <motion.div
        aria-hidden
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        onClick={onClose}
        className="absolute inset-0 bg-[rgb(0_0_0/0.4)]"
      />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={SPRING}
        // arrasta só pela alça: o resto do painel continua rolando normal
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, info) => (info.offset.y > 100 || info.velocity.y > 500) && onClose()}
        className="glass absolute inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto rounded-t-xl border-b-0"
      >
        <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
          <div aria-hidden className="flex cursor-grab touch-none justify-center pt-2 pb-3" onPointerDown={(e) => drag.start(e)}>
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
      </motion.div>
    </dialog>
  )
}
