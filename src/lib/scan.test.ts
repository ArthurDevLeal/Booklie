import { describe, expect, it } from 'vitest'
import { apply, detectCorners, enhance, homography, upright, warp, type Pixels, type Quad } from './scan'

/** Foto falsa: fundo claro com um "livro" escuro nos pixels em que `inside` é verdadeiro. */
function photo(width: number, height: number, inside: (x: number, y: number) => boolean): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = inside(x, y) ? 40 : 230
      data.set([v, v, v, 255], (y * width + x) * 4)
    }
  return { data, width, height }
}

describe('homography', () => {
  it('leva cada canto no canto correspondente', () => {
    const from: Quad = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]
    const to: Quad = [{ x: 10, y: 5 }, { x: 90, y: 20 }, { x: 80, y: 95 }, { x: 5, y: 70 }]
    const h = homography(from, to)
    from.forEach((p, i) => {
      const q = apply(h, p)
      expect(q.x).toBeCloseTo(to[i].x, 6)
      expect(q.y).toBeCloseTo(to[i].y, 6)
    })
  })
})

describe('detectCorners', () => {
  it('acha o retângulo do livro', () => {
    const q = detectCorners(photo(100, 100, (x, y) => x >= 20 && x < 70 && y >= 10 && y < 90))!
    expect(q[0].x).toBeCloseTo(0.2, 1)
    expect(q[0].y).toBeCloseTo(0.1, 1)
    expect(q[2].x).toBeCloseTo(0.7, 1)
    expect(q[2].y).toBeCloseTo(0.9, 1)
  })

  it('acha os cantos de um livro torto (fotografado de lado)', () => {
    // trapézio: em cima de 30 a 70, embaixo de 10 a 90
    const q = detectCorners(photo(100, 100, (x, y) => y >= 10 && y < 90 && x >= 30 - (y - 10) / 4 && x < 70 + (y - 10) / 4))!
    expect(q[0].x).toBeCloseTo(0.3, 1)
    expect(q[1].x).toBeCloseTo(0.7, 1)
    expect(q[2].x).toBeCloseTo(0.9, 1)
    expect(q[3].x).toBeCloseTo(0.1, 1)
  })

  it('foto lisa: não inventa cantos', () => {
    expect(detectCorners(photo(50, 50, () => false))).toBeNull()
  })
})

describe('warp', () => {
  it('recorta só o livro, na proporção dele', () => {
    const src = photo(100, 100, (x, y) => x >= 20 && x < 70 && y >= 10 && y < 90)
    const out = warp(src, [{ x: 0.2, y: 0.1 }, { x: 0.7, y: 0.1 }, { x: 0.7, y: 0.9 }, { x: 0.2, y: 0.9 }])
    expect([out.width, out.height]).toEqual([50, 80])
    // o meio e as beiradas são do livro (escuro)
    for (const [x, y] of [[25, 40], [1, 1], [48, 78]]) expect(out.data[(y * out.width + x) * 4]).toBeLessThan(60)
  })

  it('respeita o tamanho máximo', () => {
    const out = warp(photo(100, 100, () => true), [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], 40)
    expect([out.width, out.height]).toEqual([40, 40])
  })
})

describe('enhance', () => {
  it('escurece o escuro, clareia o claro e não mexe no alfa', () => {
    const px: Pixels = { data: new Uint8ClampedArray([40, 40, 40, 200, 200, 200, 200, 255]), width: 2, height: 1 }
    enhance(px)
    expect(px.data[0]).toBeLessThan(40)
    expect(px.data[4]).toBeGreaterThan(200)
    expect(px.data[3]).toBe(200)
  })
})

describe('upright', () => {
  // 2×1: vermelho à esquerda, azul à direita
  const lying = (): Pixels => ({ data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]), width: 2, height: 1 })

  it('lombada deitada fica em pé, girando para a esquerda (o fim do título vai para cima)', () => {
    const out = upright(lying())
    expect([out.width, out.height]).toEqual([1, 2])
    expect([...out.data.subarray(0, 4)]).toEqual([0, 0, 255, 255])
    expect([...out.data.subarray(4, 8)]).toEqual([255, 0, 0, 255])
  })

  it('lombada já em pé não mexe', () => {
    const tall: Pixels = { data: new Uint8ClampedArray(8), width: 1, height: 2 }
    expect(upright(tall)).toBe(tall)
  })
})
