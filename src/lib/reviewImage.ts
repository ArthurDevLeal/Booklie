// Imagem final da retrospectiva: 1080×1920 (tamanho do story), fundo rosinha, capas do ano e os números.
import { colorFor, inkOn } from './covers'
import { coverOf, largeCover } from './photos'
import type { Review } from './review'
import { font, loadCover, loadLogo, token, wrapLines } from './sticker'

const W = 1080
const H = 1920
const number = new Intl.NumberFormat('pt-BR')

export async function drawReviewImage(r: Review): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts.load(font(700, 40)), document.fonts.load(font(600, 40))]).catch(() => {})
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const ctx = canvas.getContext('2d')!
  const ink = token('--text')
  const wine = token('--rose-ink-strong')

  // fundo: rosinha com um brilho pastel no alto, como o topo da Jornada
  ctx.fillStyle = token('--bg')
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W * 0.85, 0, 0, W * 0.85, 0, 900)
  glow.addColorStop(0, token('--rose'))
  // o mesmo rosa sem opacidade: "transparent" é preto transparente e suja o degradê de cinza
  glow.addColorStop(1, `${token('--rose')}00`)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  const text = (t: string, x: number, y: number, f: string, color = ink, align: CanvasTextAlign = 'left') => {
    ctx.font = f
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(t, x, y)
  }

  text(`Meu ${r.year}`, 90, 210, font(700, 120))
  text('em livros', 90, 330, font(700, 120), wine)

  // até 6 capas, 3 por linha, das últimas terminadas (3 linhas não cabem com os números)
  const shown = r.finished.slice(-6)
  const covers = await Promise.all(shown.map((f) => loadCover(coverOf(f.book) && largeCover(coverOf(f.book)!))))
  const cw = 270
  const ch = 405
  const gap = 30
  const top = 420
  const rows = Math.ceil(shown.length / 3)
  shown.forEach((f, i) => {
    const row = Math.floor(i / 3)
    const inRow = Math.min(3, shown.length - row * 3)
    const x = (W - (inRow * cw + (inRow - 1) * gap)) / 2 + (i % 3) * (cw + gap)
    const y = top + row * (ch + gap)
    ctx.save()
    ctx.shadowColor = token('--shadow-tint')
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 16
    ctx.beginPath()
    ctx.roundRect(x, y, cw, ch, 14)
    ctx.fillStyle = f.book.spine_color ?? colorFor(f.book.title)
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, cw, ch, 14)
    ctx.clip()
    const img = covers[i]
    if (img) {
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight)
      ctx.drawImage(img, x + (cw - img.naturalWidth * s) / 2, y + (ch - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s)
    } else {
      let ty = y + 70
      const titleInk = inkOn(f.book.spine_color ?? colorFor(f.book.title)) === 'white' ? token('--on-dark') : token('--ink-dark')
      for (const line of wrapLines(ctx, f.book.title, cw - 40, font(700, 36), 4)) {
        text(line, x + 20, ty, font(700, 36), titleInk)
        ty += 44
      }
    }
    ctx.restore()
  })

  // números: três colunas
  let y = top + Math.max(rows, 1) * (ch + gap) + 110
  const stats: [string, string][] = [
    [number.format(r.finished.length), r.finished.length === 1 ? 'livro' : 'livros'],
    [number.format(r.pages), 'páginas'],
    [number.format(r.longestStreak), r.longestStreak === 1 ? 'dia seguido' : 'dias seguidos'],
  ]
  stats.forEach(([value, label], i) => {
    const cx = W / 2 + (i - 1) * 320
    text(value, cx, y, font(700, 104), wine, 'center')
    text(label, cx, y + 56, font(600, 38), ink, 'center')
  })

  if (r.favorite) {
    y += 190
    text('Favorito', W / 2, y, font(600, 38), token('--text-2'), 'center')
    for (const line of wrapLines(ctx, r.favorite.book.title, W - 180, font(700, 56), 2)) {
      y += 70
      text(line, W / 2, y, font(700, 56), ink, 'center')
    }
  }

  // marca no pé
  const logo = await loadLogo()
  const size = 84
  ctx.font = font(700, 46)
  const total = (logo ? size + 22 : 0) + ctx.measureText('BookLie').width
  const left = (W - total) / 2
  const cy = H - 130
  if (logo) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(left + size / 2, cy, size / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(logo, left, cy - size / 2, size, size)
    ctx.restore()
  }
  text('BookLie', left + (logo ? size + 22 : 0), cy + 16, font(700, 46), wine)
  return canvas
}
