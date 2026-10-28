import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { IconButton } from './IconButton'

type Props = { title: string; back?: boolean; children?: ReactNode }

export function Screen({ title, back, children }: Props) {
  const navigate = useNavigate()
  // aberto direto pela URL não tem para onde voltar: cai na tela Hoje
  const goBack = () => ((history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/'))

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

export function Soon() {
  return <p className="mt-2 text-[15px] text-ink-2">Em construção.</p>
}
