import { Link } from 'react-router'
import { colorFor, inkOn, spineSize } from '../lib/covers'
import { coverOf, photoUrl } from '../lib/photos'
import type { ShelfItem } from '../lib/shelf'

/** Lombada na prateleira: foto da lombada (v1.1) ou a capa borrada sobre a cor dela com o título serifado na vertical, selo "2x" na releitura. */
export function Spine({ item: { book, reading } }: { item: ShelfItem }) {
  const bg = book.spine_color ?? colorFor(book.title)
  const photo = book.spine_path && photoUrl(book.spine_path)
  const cover = !photo && coverOf(book)
  return (
    <Link
      to={`/livro/${book.id}`}
      aria-label={reading.reading_number >= 2 ? `${book.title}, ${reading.reading_number}ª leitura` : book.title}
      className={`relative flex shrink-0 justify-center overflow-hidden rounded-t-[4px] rounded-b-[2px] pt-2.5 shadow-[inset_-3px_0_0_rgb(0_0_0/0.14),inset_2px_0_0_rgb(255_255_255/0.18),0_6px_12px_var(--shadow-tint)] ${reading.status === 'abandoned' ? 'opacity-50' : ''}`}
      style={{ ...spineSize(book.page_count, book.id), background: photo ? `center / 100% 100% url("${photo}") ${bg}` : bg }}
    >
      {cover && <img src={cover} alt="" aria-hidden decoding="async" className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-40 blur-[3px]" />}
      {/* a foto já mostra o título */}
      <span aria-hidden className={`relative max-h-[82%] overflow-hidden font-serif text-xs font-semibold tracking-wide whitespace-nowrap [writing-mode:vertical-rl] ${photo ? 'invisible' : ''}`} style={{ color: inkOn(bg) }}>
        {book.title}
      </span>
      {reading.reading_number >= 2 && (
        <span aria-hidden className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-rose px-1 text-[9px] font-bold text-rose-ink-strong">
          {reading.reading_number}x
        </span>
      )}
    </Link>
  )
}
