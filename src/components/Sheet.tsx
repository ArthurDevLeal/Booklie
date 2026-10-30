import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Props = { open: boolean; onClose: () => void; title: string; subtitle?: string; cover?: ReactNode; action?: ReactNode; children: ReactNode }

const SPRING = { type: 'spring', bounce: 0, visualDuration: 0.35 } as const
const rise = { down: { y: '100%' }, up: { y: 0 } }

// painéis abertos agora (um sai enquanto o outro entra, ex.: menu → editar): o app só volta a responder quando o último fecha
let openCount = 0

/**
 * Painel de vidro que sobe de baixo (DESIGN §5), por cima de tudo (portal no body) e com o app atrás `inert`.
 * Não é <dialog>: o showModal() move o foco na hora e, no iPhone, o teclado e a rolagem até o campo atropelam a subida
 * (o painel teleporta e treme). Aqui o foco entra só quando a subida termina. Fecha com Esc, tocando fora ou arrastando a alça.
 */
export function Sheet({ open, ...props }: Props) {
  return <AnimatePresence propagate>{open && <Panel key="sheet" {...props} />}</AnimatePresence>
}

function Panel({ onClose, title, subtitle, cover, action, children }: Omit<Props, 'open'>) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  // o pai recria o onClose a cada render; o efeito de abrir/fechar roda uma vez só
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  }, [onClose])
  // arrasto da alça à mão, numa camada de dentro: o drag da Motion reposiciona o painel quando o layout muda e briga com a subida
  const start = useRef<{ y: number; t: number } | null>(null)
  const [drag, setDrag] = useState(0)
  const endDrag = (cancelled: boolean) => {
    const from = start.current
    start.current = null
    // fecha passando de 100 px ou num puxão rápido para baixo
    if (from && !cancelled && (drag > 100 || (drag > 20 && drag / (performance.now() - from.t) > 0.5))) onClose()
    else setDrag(0)
  }

  useEffect(() => {
    const root = document.getElementById('root')!
    const opener = document.activeElement as HTMLElement | null
    openCount++
    root.inert = true
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (--openCount === 0) root.inert = false
      opener?.focus({ preventScroll: true }) // como o <dialog>: o foco volta para quem abriu
    }
  }, [])

  // terminou de subir: agora sim o foco entra (campo com data-autofocus, senão o próprio painel)
  const focusInside = (variant: unknown) => {
    const panel = ref.current
    if (variant !== 'up' || !panel || panel.contains(document.activeElement)) return
    ;(panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel).focus({ preventScroll: true })
  }

  return createPortal(
    <div data-sheet className="fixed inset-0 z-40 text-ink">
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
        variants={rise}
        initial="down"
        animate="up"
        exit="down"
        transition={SPRING}
        onAnimationComplete={focusInside}
        className="absolute inset-x-0 bottom-0"
      >
        <div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={`max-h-[90dvh] overflow-y-auto rounded-t-xl bg-surface shadow-[0_-8px_30px_var(--shadow-tint)] px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] outline-none ${drag ? '' : 'transition-transform duration-200'}`}
          style={drag ? { transform: `translateY(${drag}px)` } : undefined}
        >
          {/* arrasta só pela alça: o resto do painel continua rolando normal */}
          <div
            aria-hidden
            className="flex cursor-grab touch-none justify-center pt-2 pb-3"
            onPointerDown={(e) => {
              start.current = { y: e.clientY, t: performance.now() }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => start.current && setDrag(Math.max(0, e.clientY - start.current.y))}
            onPointerUp={() => endDrag(false)}
            // gesto do sistema (Central de Controle, borda) interrompe o toque: o painel volta para o lugar
            onPointerCancel={() => endDrag(true)}
          >
            <span className="h-[5px] w-9 rounded-full bg-separator" />
          </div>
          <div className="mb-4 flex items-center gap-3">
            {cover}
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="font-display text-xl font-bold">
                {title}
              </h2>
              {subtitle && <p className="text-sm text-ink-2">{subtitle}</p>}
            </div>
            {action}
          </div>
          {children}
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}
