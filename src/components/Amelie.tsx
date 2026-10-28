import type { ReactNode } from 'react'

/** Avatar da Amelie (o ícone recortado em círculo, DESIGN §7). Decorativo por padrão. */
export function Amelie({ className = 'size-20', alt = '' }: { className?: string; alt?: string }) {
  return <img src="/amelie.png" alt={alt} className={`rounded-full object-cover ${className}`} />
}

/** Estado vazio: Amelie + frase centralizadas, com uma ação opcional embaixo. */
export function EmptyState({ message, className = 'pt-10', children }: { message: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <div className={`flex flex-col items-center gap-3 text-center ${className}`}>
      <Amelie />
      <p className="text-[17px] text-ink-body">{message}</p>
      {children}
    </div>
  )
}
