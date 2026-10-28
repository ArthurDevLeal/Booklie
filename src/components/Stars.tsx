import { ratingAt } from '../lib/reading'

const STAR = 'M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z'

const fmt = (rating: number) => `${String(rating).replace('.', ',')} ${rating === 1 ? 'estrela' : 'estrelas'}`

/** Estrelas só de leitura (nota de 1 a 5, com meia). 14 px em listas, 48 px no Avaliar (StarPicker). */
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span role="img" aria-label={fmt(rating)} className="flex" style={{ gap: size / 8 }}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = rating >= i ? 1 : rating >= i - 0.5 ? 0.5 : 0
        return (
          <span key={i} className="relative" style={{ width: size, height: size }}>
            <svg viewBox="0 0 24 24" aria-hidden className="absolute inset-0 size-full fill-separator">
              <path d={STAR} />
            </svg>
            <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: fill * size }}>
              <svg viewBox="0 0 24 24" aria-hidden className="fill-warning" style={{ width: size, height: size }}>
                <path d={STAR} />
              </svg>
            </span>
          </span>
        )
      })}
    </span>
  )
}

type PickerProps = { value: number | null; onChange: (rating: number) => void; valueText: string }

/**
 * Estrelas de tocar e arrastar. O range escondido dá teclado (setas) e leitor de tela;
 * o toque é tratado à parte porque o range do iPhone não pula para onde se toca.
 */
export function StarPicker({ value, onChange, valueText }: PickerProps) {
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    onChange(ratingAt(e.clientX - box.left, box.width))
  }
  return (
    <div className="flex justify-center">
      <input
        type="range"
        min={1}
        max={5}
        step={0.5}
        value={value ?? 1}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Nota"
        aria-valuetext={valueText}
        className="peer sr-only"
      />
      <div
        aria-hidden
        className="cursor-pointer touch-none rounded-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-rose-ink"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          pick(e)
        }}
        onPointerMove={(e) => e.buttons && pick(e)}
      >
        <Stars rating={value ?? 0} size={48} />
      </div>
    </div>
  )
}
