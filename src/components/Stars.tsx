const STAR = 'M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z'

/** Estrelas só de leitura (nota de 1 a 5, com meia). A versão de tocar fica no Avaliar. */
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span role="img" aria-label={`${String(rating).replace('.', ',')} ${rating === 1 ? 'estrela' : 'estrelas'}`} className="flex gap-0.5">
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
