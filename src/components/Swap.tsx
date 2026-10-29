import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'

// desliza só um pouco e esmaece, na ordem dos itens: o novo vem do lado do seguinte, o antigo sai pelo outro.
// Deslizar a largura toda fazia o conteúdo atravessar a tela por cima do resto (carrosséis, título, abas)
const slide = {
  enter: (dir: number) => ({ x: dir * 32, opacity: 0 }),
  center: { x: 0, opacity: 1, pointerEvents: 'auto' as const },
  // o que sai ainda fica por cima um instante: não pode roubar o toque do que entrou
  exit: (dir: number) => ({ x: dir * -32, opacity: 0, pointerEvents: 'none' as const }),
}

/** Conteúdo que troca no mesmo lugar (aba, passo). `index` é a posição do conteúdo atual na ordem. */
export function Swap({ index, children }: { index: number; children: ReactNode }) {
  const [last, setLast] = useState({ index, dir: 0 })
  if (last.index !== index) setLast({ index, dir: Math.sign(index - last.index) })

  return (
    // relative: o que sai fica por cima, no lugar, enquanto o novo já ocupa o espaço (popLayout)
    <div className="relative">
      <AnimatePresence mode="popLayout" initial={false} custom={last.dir}>
        <motion.div
          key={index}
          custom={last.dir}
          variants={slide}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ type: 'spring', bounce: 0, visualDuration: 0.22 }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
