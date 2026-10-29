import type { ButtonHTMLAttributes } from 'react'

// clear: vidro claro com ícone branco, para quando o botão fica sobre a capa (topo do Hoje)
type Props = ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label': string; clear?: boolean }

export function IconButton({ clear, className = '', ...props }: Props) {
  return (
    <button
      type="button"
      className={`glass press flex size-11 shrink-0 items-center justify-center rounded-full ${clear ? 'glass-clear text-on-dark' : 'text-ink'} ${className}`}
      {...props}
    />
  )
}
