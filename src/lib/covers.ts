// Cores de capa são dados do livro (books.spine_color), não da interface: por isso hex aqui.
// Tons de capa de livro, escuros o bastante para título claro por cima (ARCHITECTURE §6).
const PALETTE = ['#C4642A', '#2F6F6A', '#3D5A3A', '#6A2E5A', '#4C6A8C', '#8C2F39', '#1F3A5F', '#8A6A2E']

/** Número fixo por texto (título, id): a mesma entrada dá sempre o mesmo resultado. */
export function hashOf(text: string) {
  let hash = 0
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)!) | 0
  return Math.abs(hash)
}

/** Cor fixa por título, para capa sem imagem e lombada sem cor lida. */
export const colorFor = (title: string) => PALETTE[hashOf(title) % PALETTE.length]

/** Lombada (SCREENS §5): largura de 28 a 56 px pelas páginas, altura de 150 a 180 px fixa pelo id. */
export const spineSize = (pageCount: number, id: string) => ({
  width: Math.round(28 + (Math.min(pageCount, 900) / 900) * 28),
  height: 150 + (hashOf(id) % 31),
})

/** Lombada com foto: a mais alta da prateleira e a largura da proporção da foto (de 18 a 56 px); antes de carregar, 30 px. */
export const photoSpineSize = (ratio?: number) => ({
  width: ratio ? Math.round(Math.min(56, Math.max(18, 180 * ratio))) : 30,
  height: 180,
})

/** Cor média da capa (canvas 1×1). Imagem sem CORS ou que não carrega: cor do título. */
export function spineColor(coverUrl: string | null | undefined, title: string): Promise<string> {
  const fallback = colorFor(title)
  if (!coverUrl) return Promise.resolve(fallback)
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const timer = setTimeout(() => resolve(fallback), 4000) // não segura o Salvar por uma capa lenta
    img.onload = () => {
      clearTimeout(timer)
      try {
        const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!
        ctx.drawImage(img, 0, 0, 1, 1)
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        resolve(`#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`)
      } catch {
        resolve(fallback) // canvas "tainted"
      }
    }
    img.onerror = () => {
      clearTimeout(timer)
      resolve(fallback)
    }
    img.src = coverUrl
  })
}

/** Texto branco ou tinta escura sobre uma cor de capa/lombada, pela luminância. */
export function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? 'var(--ink-dark)' : 'white'
}

/** Mistura duas cores #rrggbb, `k` da primeira (o shader do Hoje precisa de cor pronta, não de var()). */
export function mixHex(a: string, b: string, k: number) {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => Math.round(ch(a, i) * k + ch(b, i) * (1 - k)).toString(16).padStart(2, '0')).join('')}`
}
