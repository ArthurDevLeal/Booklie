import { useCountUp } from '../lib/useCountUp'

/** Número que anima até o novo valor depois de registrar (SCREENS §3). */
export function CountUp({ value }: { value: number }) {
  return useCountUp(value)
}
