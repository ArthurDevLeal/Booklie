// "Escanear" a foto da capa/lombada (SCREENS §4): acha os cantos do livro, corrige a perspectiva e recorta.
// Funções puras sobre pixels RGBA, sem DOM: a tela (ScanCrop) só desenha e converte para Blob.

export type Pixels = { data: Uint8ClampedArray; width: number; height: number }
export type Point = { x: number; y: number }
/** Cantos em ordem: superior esquerdo, superior direito, inferior direito, inferior esquerdo. */
export type Quad = [Point, Point, Point, Point]

/**
 * Cantos do livro em coordenadas de 0 a 1, ou null se não deu para achar.
 * O fundo é a cor média da beirada da foto; o livro é o que foge dela (limiar de Otsu).
 * Os cantos são os pontos do livro mais longe em cada diagonal.
 * shortcut: fundo cheio de coisa ou livro girado ~45° confundem; o ajuste manual dos cantos cobre. Trocar por OpenCV só se isso virar rotina.
 */
export function detectCorners({ data, width, height }: Pixels): Quad | null {
  const border = Math.max(1, Math.round(Math.min(width, height) * 0.03))
  let r = 0, g = 0, b = 0, n = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (x >= border && x < width - border && y >= border && y < height - border) continue
      const i = (y * width + x) * 4
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++
    }
  r /= n; g /= n; b /= n

  const dist = new Uint8Array(width * height)
  const hist = new Array<number>(256).fill(0)
  for (let p = 0; p < dist.length; p++) {
    const i = p * 4
    const d = Math.min(255, Math.round(Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b) / Math.sqrt(3)))
    dist[p] = d
    hist[d]++
  }
  const t = otsu(hist, dist.length)

  let tl = { s: Infinity, p: { x: 0, y: 0 } }, br = { s: -Infinity, p: { x: 0, y: 0 } }
  let tr = { s: -Infinity, p: { x: 0, y: 0 } }, bl = { s: Infinity, p: { x: 0, y: 0 } }
  let inside = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (dist[y * width + x] <= t) continue
      inside++
      const p = { x: (x + 0.5) / width, y: (y + 0.5) / height }
      if (p.x + p.y < tl.s) tl = { s: p.x + p.y, p }
      if (p.x + p.y > br.s) br = { s: p.x + p.y, p }
      if (p.x - p.y > tr.s) tr = { s: p.x - p.y, p }
      if (p.x - p.y < bl.s) bl = { s: p.x - p.y, p }
    }
  const quad: Quad = [tl.p, tr.p, br.p, bl.p]
  // muito pouco ou quase tudo "livro": a separação não serviu
  const share = inside / dist.length
  if (share < 0.08 || share > 0.97 || area(quad) < 0.08) return null
  return quad
}

/** Limiar de Otsu num histograma de 0 a 255. */
function otsu(hist: number[], total: number) {
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * hist[i]
  let sumB = 0, wB = 0, best = 0, threshold = 0
  for (let i = 0; i < 256; i++) {
    wB += hist[i]
    if (!wB || wB === total) continue
    sumB += i * hist[i]
    const mB = sumB / wB, mF = (sum - sumB) / (total - wB)
    const between = wB * (total - wB) * (mB - mF) ** 2
    if (between > best) [best, threshold] = [between, i]
  }
  return threshold
}

/** Área do quadrilátero (fórmula do cadarço). */
export const area = (q: Quad) => Math.abs(q.reduce((s, p, i) => s + p.x * q[(i + 1) % 4].y - q[(i + 1) % 4].x * p.y, 0)) / 2

/** Cantos padrão quando a detecção não acha nada: 8% para dentro da beirada. */
export const DEFAULT_QUAD: Quad = [{ x: 0.08, y: 0.08 }, { x: 0.92, y: 0.08 }, { x: 0.92, y: 0.92 }, { x: 0.08, y: 0.92 }]

/** Homografia que leva `from[i]` em `to[i]` (8 incógnitas, h33 = 1), como matriz 3×3 em linha. */
export function homography(from: Quad, to: Quad): number[] {
  const m: number[][] = []
  from.forEach(({ x, y }, i) => {
    const { x: u, y: v } = to[i]
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    m.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  })
  // eliminação de Gauss com pivô parcial
  for (let c = 0; c < 8; c++) {
    let pivot = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[pivot][c])) pivot = r
    ;[m[c], m[pivot]] = [m[pivot], m[c]]
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const f = m[r][c] / m[c][c]
      for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k]
    }
  }
  return [...m.map((row, i) => row[8] / row[i]), 1]
}

export const apply = (h: number[], { x, y }: Point): Point => {
  const w = h[6] * x + h[7] * y + h[8]
  return { x: (h[0] * x + h[1] * y + h[2]) / w, y: (h[3] * x + h[4] * y + h[5]) / w }
}

/**
 * Recorta o quadrilátero `quad` (de 0 a 1) e desentorta para um retângulo.
 * O tamanho sai das bordas mais compridas do quadrilátero, então a proporção do livro fica.
 */
export function warp(src: Pixels, quad: Quad, maxSide = 1600): Pixels {
  const px = quad.map((p) => ({ x: p.x * src.width, y: p.y * src.height })) as Quad
  const len = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  let w = Math.max(len(px[0], px[1]), len(px[3], px[2]))
  let h = Math.max(len(px[0], px[3]), len(px[1], px[2]))
  const scale = Math.min(1, maxSide / Math.max(w, h))
  w = Math.max(1, Math.round(w * scale))
  h = Math.max(1, Math.round(h * scale))

  // do retângulo de saída para a foto: cada pixel de saída busca a sua cor lá
  const H = homography([{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }], px)
  const out = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const s = apply(H, { x: x + 0.5, y: y + 0.5 })
      sample(src, s.x - 0.5, s.y - 0.5, out, (y * w + x) * 4)
    }
  return { data: out, width: w, height: h }
}

/** Bilinear, com a borda repetida. */
function sample({ data, width, height }: Pixels, x: number, y: number, out: Uint8ClampedArray, o: number) {
  x = Math.min(Math.max(x, 0), width - 1)
  y = Math.min(Math.max(y, 0), height - 1)
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const x1 = Math.min(x0 + 1, width - 1), y1 = Math.min(y0 + 1, height - 1)
  const fx = x - x0, fy = y - y0
  const a = (y0 * width + x0) * 4, b = (y0 * width + x1) * 4, c = (y1 * width + x0) * 4, d = (y1 * width + x1) * 4
  for (let k = 0; k < 4; k++)
    out[o + k] = (data[a + k] * (1 - fx) + data[b + k] * fx) * (1 - fy) + (data[c + k] * (1 - fx) + data[d + k] * fx) * fy
}

/**
 * Gira 90° no sentido anti-horário: a lombada fotografada deitada fica em pé, como na prateleira.
 * shortcut: supõe o título lido da esquerda para a direita na foto (padrão dos livros brasileiros, de baixo para cima em pé); acrescentar um botão de girar se aparecer livro de cabeça para baixo.
 */
export function rotateLeft({ data, width, height }: Pixels): Pixels {
  const out = new Uint8ClampedArray(data.length)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) out.set(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4), ((width - 1 - x) * height + y) * 4)
  return { data: out, width: height, height: width }
}

/** Lombada sempre em pé: deitada (mais larga que alta), gira. */
export const upright = (px: Pixels) => (px.width > px.height ? rotateLeft(px) : px)

// realce leve: os mesmos números do filtro CSS da prévia (ENHANCE_CSS), para o resultado sair igual ao que ela viu
const CONTRAST = 1.2
const BRIGHTNESS = 1.05
export const ENHANCE_CSS = `brightness(${BRIGHTNESS}) contrast(${CONTRAST})`

/** Mais contraste e um pouco mais de luz, sem mexer no tom (a cor da lombada sai da foto). Altera no lugar. */
export function enhance({ data }: Pixels) {
  for (let i = 0; i < data.length; i += 4)
    for (let k = 0; k < 3; k++) data[i + k] = (Math.min(255, data[i + k] * BRIGHTNESS) - 127.5) * CONTRAST + 127.5
}
