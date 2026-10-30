import type { ButtonHTMLAttributes } from 'react'

// uma principal por tela (DESIGN §1 e §5): vinho cheio com texto branco; a cinza e a só-texto para ações secundárias
const VARIANTS = {
  // filete de luz em cima: o mesmo brilho de borda do vidro, sem ser vidro (DESIGN §3)
  primary: 'h-[54px] bg-wine text-[17px] font-semibold text-on-wine shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_10px_24px_var(--shadow-wine)]',
  secondary: 'h-14 bg-surface-2 text-[17px] font-semibold text-ink',
  text: 'h-12 text-[15px] font-semibold text-accent',
  // menor, dentro de cards
  compact: 'h-11 bg-wine text-base font-semibold text-on-wine shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_8px_20px_var(--shadow-wine)]',
  // pílula branca sobre o campo vinho (topo do Hoje)
  onWine: 'h-[50px] bg-on-wine text-[17px] font-semibold text-wine shadow-[0_10px_24px_rgb(0_0_0/0.22)]',
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }

/** Botão de largura total. Para ícone sozinho, use IconButton. */
export function Button({ variant = 'primary', className = '', ...props }: Props) {
  return (
    <button
      type="button"
      // afunda um pouco no toque, como botão nativo
      className={`flex w-full items-center justify-center gap-2 rounded-full transition-[scale,opacity] duration-200 ease-out active:scale-[0.97] active:opacity-85 disabled:opacity-50 motion-reduce:transition-none ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}
