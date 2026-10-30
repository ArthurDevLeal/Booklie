import NumberFlow from '@number-flow/react'
import { useReducedMotionConfig } from 'motion/react'

/**
 * Número que rola como odômetro quando muda (NumberFlow, DESIGN §6): depois de registrar, vai do antigo ao novo.
 * Ao aparecer já vem pronto: subir do zero fazia dígitos fantasma entrarem de lado. Com menos movimento, troca direto.
 */
export function CountUp({ value }: { value: number }) {
  const reduced = useReducedMotionConfig()
  return <NumberFlow value={value} locales="pt-BR" animated={!reduced} respectMotionPreference={false} />
}
