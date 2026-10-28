import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label': string }

export function IconButton({ className = '', ...props }: Props) {
  return (
    <button
      type="button"
      className={`glass flex size-11 shrink-0 items-center justify-center rounded-full text-ink ${className}`}
      {...props}
    />
  )
}
