import type { ButtonHTMLAttributes } from 'react'

// variantes do canvas: uma principal por tela (DESIGN §1 e §5), a cinza e a só-texto para ações secundárias
const VARIANTS = {
  primary: 'h-[54px] bg-rose text-lg font-bold text-rose-ink-strong shadow-[0_10px_24px_var(--shadow-tint)]',
  secondary: 'h-14 bg-surface-2 text-lg font-semibold text-ink',
  text: 'h-12 text-[15px] font-semibold text-accent',
  // menor, dentro de cards (Registrar leitura no Hoje)
  compact: 'h-11 bg-rose text-base font-bold text-rose-ink-strong shadow-[0_8px_20px_var(--shadow-tint)]',
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }

/** Botão de largura total. Para ícone sozinho, use IconButton. */
export function Button({ variant = 'primary', className = '', ...props }: Props) {
  return (
    <button
      type="button"
      className={`flex w-full items-center justify-center gap-2 rounded-full disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}
