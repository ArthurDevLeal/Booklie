import { useState } from 'react'
import { colorFor, inkOn } from '../lib/covers'

type Props = { title: string; url?: string | null; color?: string | null; className?: string }

/** Capa 2:3. Sem imagem (ou se ela falhar): bloco na cor do livro com o título. */
export function BookCover({ title, url, color, className = 'w-16' }: Props) {
  const [failed, setFailed] = useState(false)
  const bg = color ?? colorFor(title)

  return (
    <div
      className={`@container relative aspect-[2/3] shrink-0 overflow-hidden rounded-sm shadow-[0_6px_14px_var(--shadow-tint)] ${className}`}
      style={{ background: bg }}
    >
      {url && !failed ? (
        <img src={url} alt="" onError={() => setFailed(true)} className="size-full object-cover" />
      ) : (
        <span className="absolute inset-x-[8%] top-[6%] line-clamp-4 font-display text-[14cqw] leading-tight font-bold" style={{ color: inkOn(bg) }}>
          {title}
        </span>
      )}
    </div>
  )
}
