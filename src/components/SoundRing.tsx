import { useEffect, useRef } from 'react'
import { soundAnalyser } from '../lib/sounds'

// medidas em px do desenho (o CSS encolhe tudo junto em tela pequena)
const SIZE = 340
const BARS = 72
const INNER = 80 // raio onde as barras nascem: logo fora da Amelie
const REACH = 80 // comprimento máximo de uma barra

/**
 * - live: segue as frequências do som do BookLie tocando, e a Amelie pulsa com os graves.
 * - groove: batida inventada (~96 bpm) para quando a música vem do Spotify: o celular não deixa um site ouvir outro app.
 * - idle: uma onda leve.
 */
export type RingMode = 'live' | 'groove' | 'idle'

const BEAT = 60_000 / 96

/**
 * Visualizador de música em círculo com a Amelie no meio (Hora da leitura, SCREENS §11).
 * Desenha num canvas a cada quadro, com um traço só (um stroke com brilho): leve no iPhone.
 */
export function SoundRing({ mode }: { mode: RingMode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const amelie = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    el.width = el.height = SIZE * dpr
    ctx.scale(dpr, dpr)

    const css = getComputedStyle(document.documentElement)
    const token = (name: string) => css.getPropertyValue(name).trim()
    const c = SIZE / 2
    // a cor dá a volta no círculo, como na referência, mas nas cores do app (Safari antigo: rosa liso)
    ctx.strokeStyle = token('--rose')
    if (typeof ctx.createConicGradient === 'function') {
      const paint = ctx.createConicGradient(Math.PI / 2, c, c)
      paint.addColorStop(0, token('--rose'))
      paint.addColorStop(0.3, token('--rose-ink'))
      paint.addColorStop(0.5, token('--amber'))
      paint.addColorStop(0.7, token('--rose-ink'))
      paint.addColorStop(1, token('--rose'))
      ctx.strokeStyle = paint
    }
    ctx.lineWidth = 3.5
    ctx.lineCap = 'round'
    ctx.shadowColor = token('--rose-ink')
    ctx.shadowBlur = 12

    const data = new Uint8Array(512)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const side = BARS / 2
    // cada barra de um lado olha uma faixa, em escala logarítmica de ~23 Hz a ~2,8 kHz (onde estão a chuva, o mar e a música)
    const bins = Array.from({ length: side }, (_, h) => Math.round(120 ** (h / (side - 1))))

    const draw = (time: number) => {
      const analyser = mode === 'live' ? soundAnalyser() : undefined
      // batida: sobe no tempo e cai rápido; de 4 em 4, uma mais forte
      const beat = (time % BEAT) / BEAT
      const pulse = mode === 'groove' ? Math.exp(-beat * 5) * (Math.floor(time / BEAT) % 4 === 0 ? 1 : 0.7) : 0
      analyser?.getByteFrequencyData(data)
      ctx.clearRect(0, 0, SIZE, SIZE)
      ctx.beginPath()
      let bass = 0
      for (let i = 0; i < BARS; i++) {
        // espelhado: os dois lados mostram as mesmas frequências, graves embaixo e agudos em cima
        const half = i < side ? i : BARS - 1 - i
        const idle = 0.1 + 0.06 * Math.sin(time / 700 + half * 0.35)
        // os agudos são mais fracos: um reforço crescente para o círculo todo se mexer
        const heard = analyser
          ? Math.min(((data[bins[half]] / 255) * (0.75 + (half / side) * 0.9)) ** 1.4, 1)
          : // groove: graves batem forte, agudos tremem com um brilho que corre pelo círculo
            pulse * (0.75 - (half / side) * 0.45) * (0.7 + 0.3 * Math.sin(time / 90 + half * 1.7))
        const level = Math.max(heard, mode === 'idle' ? idle : idle * 0.6)
        if (half < 6) bass += heard / 6
        const angle = Math.PI / 2 + (i / BARS) * Math.PI * 2
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
        const end = INNER + 4 + level * REACH
        ctx.moveTo(c + cos * INNER, c + sin * INNER)
        ctx.lineTo(c + cos * end, c + sin * end)
      }
      ctx.stroke()
      // a Amelie "dança" com os graves
      if (amelie.current) amelie.current.style.transform = `scale(${1 + Math.min(bass, 1) * 0.1})`
      if (!reduced) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [mode])

  return (
    <div aria-hidden className="relative flex size-[min(340px,86vw,44dvh)] items-center justify-center">
      <canvas ref={canvas} className="absolute inset-0 size-full" />
      <img ref={amelie} src="/amelie.png" alt="" className="size-[42%] rounded-full object-cover shadow-[0_10px_30px_var(--shadow-dark)] will-change-transform" />
    </div>
  )
}
