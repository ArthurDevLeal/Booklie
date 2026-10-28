import type { ReactNode } from 'react'

/** Grupo de formulário do canvas: card com linhas de 50 px separadas por linha fina. */
export function Group({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-separator rounded-[20px] bg-surface px-4 shadow-[0_1px_0_var(--separator)]">{children}</div>
}

export function Row({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex h-[50px] items-center gap-3 text-base">
      <label htmlFor={htmlFor} className="w-[72px] shrink-0 text-[15px] text-ink-2">
        {label}
      </label>
      {children}
    </div>
  )
}

/** Botão principal: pastel, 54 px, um por tela (DESIGN §1 e §5). */
export function PrimaryButton({ children, className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-rose text-lg font-bold text-rose-ink-strong shadow-[0_10px_24px_var(--shadow-tint)] disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
