import { useCountUp } from '../lib/useCountUp'

/** Número que anima até o novo valor depois de registrar (SCREENS §3). */
export function CountUp({ value, format }: { value: number; format?: (n: number) => string }) {
  const n = useCountUp(value)
  return format ? format(n) : n
}
