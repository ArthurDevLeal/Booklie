// Adesivo da citação: a foto recortada da página ou o texto digitado, com o livro embaixo.
// Mesmo desenho do adesivo de leitura (sticker.ts): canvas 2D, PNG, prévia = arquivo.
import type { Book, Quote } from './db'
import { font, inkStyle, loadLogo, token, W, wrapLines, type Brand, type Ink } from './sticker'

export type QuoteMode = 'photo' | 'text'
/** Fundo: transparente (adesivo para o story) ou cartão rosinha (para mandar no WhatsApp, que pinta o transparente de preto). */
export type Backing = 'none' | 'card'

export type QuoteStickerOptions = { mode: QuoteMode; ink: Ink; brand: Brand; backing: Backing; quote: Quote; book: Book; photo: HTMLImageElement | null }

/** Linha do pé: autor e página, sem "·" (DESIGN §1). */
export function attribution(book: Pick<Book, 'authors'>, page: number | null) {
  const author = book.authors.join(', ')
  if (page == null) return author
  return author ? `${author}, página ${page}` : `Página ${page}`
}

export async function drawQuoteSticker(o: QuoteStickerOptions): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts.load(font(700, 40)), document.fonts.load(font(600, 40))]).catch(() => {})
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: 3200 })
  const ctx = canvas.getContext('2d')!
  // no cartão claro o texto é sempre escuro: branco sumiria
  const { color, shadow } = inkStyle(o.backing === 'card' ? 'dark' : o.ink)
  const shadowed = o.backing === 'none'
  const logo = o.brand === 'logo' || o.brand === 'both' ? await loadLogo() : null
  const showName = o.brand === 'name' || o.brand === 'both' || (o.brand === 'logo' && !logo)
  const pad = o.backing === 'card' ? 110 : 70

  const text = (t: string, x: number, y: number, f: string, alpha = 1, align: CanvasTextAlign = 'center') => {
    ctx.save()
    if (shadowed) {
      ctx.shadowColor = shadow
      ctx.shadowBlur = o.ink === 'light' ? 18 : 8
      ctx.shadowOffsetY = ctx.shadowBlur / 5
    }
    ctx.fillStyle = color
    ctx.font = f
    ctx.textAlign = align
    ctx.globalAlpha = alpha
    ctx.fillText(t, x, y)
    ctx.restore()
  }

  let y = pad
  if (o.mode === 'photo' && o.photo) y = drawPhoto(o.photo, y)
  else y = drawText(y)

  // livro: título e autor/página
  y += 100
  for (const line of wrapLines(ctx, `— ${o.book.title}`, W - 2 * pad, font(700, 48), 2)) {
    text(line, W / 2, y, font(700, 48))
    y += 60
  }
  const by = attribution(o.book, o.quote.page)
  if (by) {
    text(wrapLines(ctx, by, W - 2 * pad, font(600, 38), 1)[0], W / 2, y, font(600, 38), 0.85)
    y += 10
  }

  if (o.brand !== 'none') {
    const size = 88
    const gap = 22
    const nameFont = font(700, 46)
    ctx.font = nameFont
    const total = (logo ? size : 0) + (logo && showName ? gap : 0) + (showName ? ctx.measureText('BookLie').width : 0)
    const left = (W - total) / 2
    const cy = y + 70 + size / 2
    y += 70 + size
    if (logo) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(left + size / 2, cy, size / 2, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(logo, left, cy - size / 2, size, size)
      ctx.restore()
    }
    if (showName) text('BookLie', left + (logo ? size + gap : 0), cy + 16, nameFont, 0.9, 'left')
  }

  const height = Math.ceil(y + pad)
  const out = Object.assign(document.createElement('canvas'), { width: W, height })
  const octx = out.getContext('2d')!
  if (o.backing === 'card') {
    octx.fillStyle = token('--bg')
    octx.beginPath()
    octx.roundRect(0, 0, W, height, 56)
    octx.fill()
  }
  octx.drawImage(canvas, 0, 0)
  return out

  /** A página fotografada inteira, sem cortar, num cartão com sombra de papel apoiado. */
  function drawPhoto(img: HTMLImageElement, top: number) {
    const maxW = W - 2 * pad
    const maxH = 1500
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight)
    const w = img.naturalWidth * scale
    const h = img.naturalHeight * scale
    const x = (W - w) / 2
    ctx.save()
    ctx.shadowColor = token('--sticker-shadow-dark')
    ctx.shadowBlur = 50
    ctx.shadowOffsetY = 20
    ctx.beginPath()
    ctx.roundRect(x, top, w, h, 24)
    ctx.fillStyle = token('--surface')
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, top, w, h, 24)
    ctx.clip()
    ctx.drawImage(img, x, top, w, h)
    ctx.restore()
    return top + h
  }

  /** Aspas grandes e o trecho. Trecho longo diminui a letra antes de cortar. */
  function drawText(top: number) {
    const body = o.quote.text ?? ''
    const width = W - 2 * pad
    let size = 64
    let lines = wrapLines(ctx, body, width, font(600, size), 99)
    while (lines.length > 9 && size > 42) {
      size -= 4
      lines = wrapLines(ctx, body, width, font(600, size), 99)
    }
    lines = wrapLines(ctx, body, width, font(600, size), 14)
    // no cartão as aspas levam o rosa do app; transparente, a mesma cor do texto
    if (o.backing === 'card') {
      ctx.fillStyle = token('--rose-ink')
      ctx.font = font(700, 240)
      ctx.textAlign = 'center'
      ctx.fillText('“', W / 2, top + 170)
    } else text('“', W / 2, top + 170, font(700, 240), 0.55)
    let y = top + 150
    for (const line of lines) {
      y += size * 1.35
      text(line, W / 2, y, font(600, size))
    }
    return y
  }
}
