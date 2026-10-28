import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'

// a tela inteira desliza na ordem dos itens: indo para o seguinte, o novo vem da direita e o antigo sai pela esquerda
const slide = {
  enter: (dir: number) => ({ x: `${dir * 100}%` }),
  center: { x: 0 },
  exit: (dir: number) => ({ x: `${dir * -100}%` }),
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
          transition={{ type: 'spring', bounce: 0, visualDuration: 0.3 }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
