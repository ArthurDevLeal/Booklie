import { BookCover } from './BookCover'

type Props = { title: string; url?: string | null; color?: string | null; pages: number; width: number }

/**
 * Livro em 3D (CSS): a capa de verdade virada de leve, com o corte das páginas aparecendo à direita e a contracapa atrás.
 * A grossura vem do número de páginas, então um livro de 96 páginas parece fino e um de 600, gordo.
 */
export function Book3D({ title, url, color, pages, width }: Props) {
  const depth = Math.round(Math.min(Math.max(pages / 10, 10), 34))
  const height = (width * 3) / 2
  return (
    <div className="[perspective:900px]" style={{ width: width + depth / 2, height }}>
      <div className="relative size-full [transform:rotateY(-32deg)] [transform-style:preserve-3d]" style={{ width }}>
        {/* contracapa, atrás de tudo, na cor do livro */}
        <span aria-hidden className="absolute inset-0 rounded-sm shadow-[0_18px_36px_rgb(0_0_0/0.4)]" style={{ background: color ?? 'var(--ink-dark)', transform: `translateZ(${-depth / 2}px)` }} />
        {/* corte das páginas: faixa de papel girada 90° na beirada direita, com as linhas das folhas */}
        <span
          aria-hidden
          className="absolute top-[1.5%] h-[97%] bg-paper bg-[repeating-linear-gradient(90deg,transparent_0_2px,var(--paper-line)_2px_3px)]"
          style={{ width: depth, left: width - depth / 2 - 2, transform: 'rotateY(90deg)' }}
        />
        <div className="absolute inset-0" style={{ transform: `translateZ(${depth / 2}px)` }}>
          <BookCover title={title} url={url} color={color} className="w-full" />
          {/* dobra da lombada: o vinco que toda capa dura tem perto da costura */}
          <span aria-hidden className="absolute inset-y-0 left-[5%] w-[3px] bg-linear-to-r from-ink-dark/25 via-on-dark/25 to-transparent" />
        </div>
      </div>
    </div>
  )
}
