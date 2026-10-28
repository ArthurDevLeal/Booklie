import { useEffect, useRef, useState } from 'react'

/** Número que sobe (ou desce) até o novo valor em 600 ms, ease-out (DESIGN §6). Sem animação com reduced motion. */
export function useCountUp(value: number) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)

  useEffect(() => {
    const start = from.current
    if (start === value || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = value
      setShown(value)
      return
    }
    const t0 = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const k = Math.min((now - t0) / 600, 1)
      from.current = Math.round(start + (value - start) * (1 - (1 - k) ** 3))
      setShown(from.current)
      if (k < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])

  return shown
}
