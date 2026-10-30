import { MeshGradient } from '@paper-design/shaders-react'
import { useReducedMotionConfig } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { mixHex } from '../lib/covers'
import { token } from '../lib/sticker'

const dark = matchMedia('(prefers-color-scheme: dark)')
const onScheme = (cb: () => void) => {
  dark.addEventListener('change', cb)
  return () => dark.removeEventListener('change', cb)
}

/**
 * O pano vinho vivo (topo do Hoje): gradiente de malha em WebGL (Paper Shaders) que se mexe devagar, com grão de tecido.
 * `tint` puxa um pouco da cor do livro à vista. Para quando a tela fica coberta (abas `inert`, painel aberto),
 * quando sai da tela ou com menos movimento; o próprio shader já para com o app em segundo plano.
 */
export function WineField({ tint, className = '' }: { tint?: string | null; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionConfig()
  useSyncExternalStore(onScheme, () => dark.matches) // re-renderiza na troca de tema
  const [covered, setCovered] = useState(false)

  useEffect(() => {
    const check = () => setCovered(!!ref.current?.closest('[inert]'))
    const mo = new MutationObserver(check)
    mo.observe(document.body, { attributes: true, attributeFilter: ['inert'], subtree: true })
    const frame = requestAnimationFrame(check) // já pode nascer coberta (abriu o app em outra aba)
    return () => (mo.disconnect(), cancelAnimationFrame(frame))
  }, [])

  // relido a cada troca de tema: os tokens mudam de valor no escuro
  const wine = token('--wine')
  const deep = token('--wine-deep')
  const bow = token('--bow')
  const colors = [deep, wine, /^#[0-9a-f]{6}$/i.test(tint ?? '') ? mixHex(tint!, wine, 0.4) : wine, mixHex(bow, wine, 0.55)]

  return (
    <div ref={ref} aria-hidden className={`bg-wine ${className}`}>
      <MeshGradient
        className="size-full"
        colors={colors}
        distortion={0.85}
        swirl={0.35}
        grainOverlay={0.18}
        grainMixer={0.25}
        speed={reduced || covered ? 0 : 0.25}
        // o vidro dos botões e o desfoque não precisam de nitidez de retina
        minPixelRatio={1}
        maxPixelCount={500_000}
      />
    </div>
  )
}
