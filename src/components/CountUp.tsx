import NumberFlow from '@number-flow/react'
import { useReducedMotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'

/**
 * Número que rola como odômetro (NumberFlow, DESIGN §6): ao aparecer sobe do zero, depois de registrar vai do antigo ao novo.
 * Com menos movimento (iPhone ou o ajuste do Perfil), troca direto.
 */
export function CountUp({ value }: { value: number }) {
  const reduced = useReducedMotionConfig()
  const [shown, setShown] = useState(reduced ? value : 0)
  // um quadro depois de montar: o NumberFlow só anima mudança de valor, e o "sobe do zero" é uma mudança
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <NumberFlow value={shown} locales="pt-BR" animated={!reduced} respectMotionPreference={false} />
}
