import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useBack } from '../lib/useBack'
import { IconButton } from './IconButton'

type Props = { title: string; back?: boolean; children?: ReactNode }

export function Screen({ title, back, children }: Props) {
  const goBack = useBack()

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
      {back && (
        <IconButton aria-label="Voltar" onClick={goBack} className="mb-2">
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
      )}
      <h1 className="font-display text-[34px] leading-tight font-bold tracking-[-0.4px]">{title}</h1>
      {children}
    </main>
  )
}

/**
 * Faixa desfocada embaixo do relógio, presa no topo de quem rola (primeiro filho da camada que rola).
 * Cobre só a área do sistema: o topo das telas começa 12 px abaixo dela e fica nítido parado.
 */
export function ScrollEdge() {
  return <div aria-hidden className="scroll-edge pointer-events-none sticky top-0 z-30 -mb-[calc(env(safe-area-inset-top)+8px)] h-[calc(env(safe-area-inset-top)+8px)]" />
}

export function Soon() {
  return <p className="mt-2 text-[15px] text-ink-2">Em construção.</p>
}
