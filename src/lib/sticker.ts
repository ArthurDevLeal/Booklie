// Adesivo de leitura (estilo Strava): PNG transparente para colar por cima de uma foto no story.
// Os números saem das funções de reading.ts; o desenho é canvas 2D puro, o mesmo para a prévia e para o arquivo.
import { colorFor, inkOn } from './covers'
import type { Book, Reading, ReadingLog } from './db'
import { currentPage, dailyGoal, percent, streak, yearTotals } from './reading'

export type StatKey = 'progress' | 'today' | 'streak' | 'goal' | 'rating' | 'year'
export type Template = 'cover' | 'row' | 'numbers'
export type Ink = 'light' | 'dark' | 'wine'
/** Propaganda no pé do adesivo: nada, só o nome, só a Amelie ou os dois. */
export type Brand = 'none' | 'name' | 'logo' | 'both'

/** label: título curto (modelo Números); value + unit: o número; phrase: o que vem depois do número nos outros modelos. */
export type Stat = { key: StatKey; label: string; value: string; unit: string; phrase: string; on: boolean }

type StatsInput = { book: Book; reading: Reading; logs: ReadingLog[]; allLogs: ReadingLog[]; readings: Reading[]; today: string }

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** Números que dá para pôr no adesivo, na ordem de exibição. Só entra o que existe; `on` = ligado de começo (PRD: progresso, hoje e streak). */
export function stickerStats({ book, reading, logs, allLogs, readings, today }: StatsInput): Stat[] {
  const page = currentPage(book.page_count, logs)
  const finished = reading.status === 'finished'
  const readToday = Math.max(logs.filter((l) => !l.deleted_at && l.logged_on === today).reduce((t, l) => t + l.pages, 0), 0)
  const days = streak(allLogs, today).current
  const goal = dailyGoal(reading, book.page_count, logs, today)
  const year = Number(today.slice(0, 4))
  const books = yearTotals(readings, allLogs, year).books
  const stats: (Stat | false)[] = [
    {
      key: 'progress',
      label: finished ? 'Lido' : 'Progresso',
      value: `${finished ? 100 : percent(page, book.page_count)}%`,
      unit: '',
      phrase: finished ? `${book.page_count} páginas lidas` : `página ${page} de ${book.page_count}`,
      on: true,
    },
    readToday > 0 && { key: 'today', label: 'Hoje', value: String(readToday), unit: plural(readToday, 'página', 'páginas'), phrase: plural(readToday, 'página hoje', 'páginas hoje'), on: true },
    days > 0 && { key: 'streak', label: 'Sequência', value: String(days), unit: plural(days, 'dia', 'dias'), phrase: plural(days, 'dia seguido', 'dias seguidos'), on: true },
    !!goal && goal.goal > 0 && goal.left === 0 && { key: 'goal', label: 'Meta do dia', value: 'Feita', unit: '', phrase: 'meta do dia', on: false },
    finished && reading.rating != null && {
      key: 'rating',
      label: 'Minha nota',
      value: String(reading.rating).replace('.', ','),
      unit: 'de 5',
      phrase: 'de 5',
      on: false,
    },
    books > 0 && { key: 'year', label: `Em ${year}`, value: String(books), unit: plural(books, 'livro', 'livros'), phrase: `${plural(books, 'livro', 'livros')} em ${year}`, on: false },
  ]
  return stats.filter((s) => s !== false)
}

// ===== desenho =====

// ícones do lucide (viewBox 24, traço 2), os mesmos da interface, como caminho para o canvas
const ICONS: Record<Exclude<StatKey, 'progress'>, string[]> = {
  today: ['M12 7v14', 'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z'],
  streak: ['M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'],
  goal: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z', 'M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0z', 'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z'],
  rating: [
    'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z',
  ],
  year: ['m16 6 4 14', 'M12 6v14', 'M8 8v12', 'M4 4v16'],
}

export const W = 1080
const DISPLAY = "'Bricolage Grotesque Variable', -apple-system, sans-serif"
export const font = (weight: 600 | 700, size: number) => `${weight} ${size}px ${DISPLAY}`

/** Cor de um token do tokens.css (o canvas não entende var()). */
export const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** Texto + sombra. Branco leva sombra escura (lê sobre céu claro); tinta e vinho levam um halo claro (lê sobre foto escura). */
export function inkStyle(ink: Ink) {
  if (ink === 'light') return { color: token('--on-dark'), shadow: token('--sticker-shadow-dark') }
  return { color: token(ink === 'dark' ? '--ink-dark' : '--wine'), shadow: token('--sticker-shadow-light') }
}

export type StickerOptions = { template: Template; ink: Ink; stats: Stat[]; brand: Brand; book: Book; cover: HTMLImageElement | null }

/** Desenha o adesivo e devolve o canvas já recortado na altura certa. */
export async function drawSticker(o: StickerOptions): Promise<HTMLCanvasElement> {
  // sem a Quicksand (falhou ao baixar) o adesivo sai na fonte do sistema, mas sai
  await Promise.all([document.fonts.load(font(700, 40)), document.fonts.load(font(600, 40))]).catch(() => {})
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: 2600 })
  const ctx = canvas.getContext('2d')!
  const { color, shadow } = inkStyle(o.ink)
  // logo que não carregou: cai para o nome, a propaganda não some
  const logo = o.brand === 'logo' || o.brand === 'both' ? await loadLogo() : null
  const showName = o.brand === 'name' || o.brand === 'both' || (o.brand === 'logo' && !logo)
  const shown = o.stats.filter((s) => s.on)
  const progress = shown.find((s) => s.key === 'progress')
  const others = shown.filter((s) => s.key !== 'progress')

  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.textBaseline = 'alphabetic'
  const withShadow = (blur: number, draw: () => void) => {
    ctx.save()
    ctx.shadowColor = shadow
    ctx.shadowBlur = blur
    ctx.shadowOffsetY = blur / 5
    draw()
    ctx.restore()
  }
  // halo claro curto: espalhado demais vira mancha em volta da letra
  const textBlur = o.ink === 'light' ? 18 : 8
  const text = (t: string, x: number, y: number, f: string, align: CanvasTextAlign = 'center', alpha = 1) =>
    withShadow(textBlur, () => {
      ctx.font = f
      ctx.textAlign = align
      ctx.globalAlpha = alpha
      ctx.fillText(t, x, y)
    })

  let bottom: number
  if (o.template === 'cover') bottom = drawCoverTemplate()
  else if (o.template === 'row') bottom = drawRowTemplate()
  else bottom = drawNumbersTemplate()

  if (o.brand !== 'none') {
    const size = 96
    const gap = 24
    const nameFont = font(700, 50)
    const total = (logo ? size : 0) + (logo && showName ? gap : 0) + (showName ? measure('BookLie', nameFont) : 0)
    const left = (W - total) / 2
    const cy = bottom + 70 + size / 2
    bottom += 70 + size
    if (logo) {
      withShadow(16, () => {
        ctx.beginPath()
        ctx.arc(left + size / 2, cy, size / 2, 0, Math.PI * 2)
        ctx.fill() // a sombra do disco; a imagem cobre o disco inteiro
      })
      ctx.save()
      ctx.beginPath()
      ctx.arc(left + size / 2, cy, size / 2, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(logo, left, cy - size / 2, size, size)
      ctx.restore()
    }
    if (showName) text('BookLie', left + (logo ? size + gap : 0), cy + 17, nameFont, 'left', 0.9)
  }

  // recorta: o desenho foi feito numa tela alta e sobra espaço vazio embaixo
  const height = Math.ceil(bottom + 60)
  const out = Object.assign(document.createElement('canvas'), { width: W, height })
  out.getContext('2d')!.drawImage(canvas, 0, 0)
  return out

  /** Capa grande no centro, título e % embaixo, números numa linha. */
  function drawCoverTemplate() {
    const cw = 480
    const ch = cw * 1.5
    drawCover((W - cw) / 2, 70, cw, ch, 28)
    let y = 70 + ch + 100
    for (const line of wrap(o.book.title, 920, font(700, 60), 2)) {
      text(line, W / 2, y, font(700, 60))
      y += 72
    }
    if (progress) {
      y += 150
      text(progress.value, W / 2, y, font(700, 190))
      y += 66
      text(progress.phrase, W / 2, y, font(600, 46), 'center', 0.9)
      y += 44
      bar((W - 640) / 2, y, 640, 18, Number.parseInt(progress.value))
      y += 18
    }
    if (others.length) {
      y += 70
      const perRow = Math.min(others.length, 3)
      const colW = Math.min(340, (W - 80) / perRow)
      others.forEach((s, i) => {
        const col = i % perRow
        const rowY = y + Math.floor(i / perRow) * 240
        const n = Math.min(perRow, others.length - Math.floor(i / perRow) * perRow)
        const cx = W / 2 + (col - (n - 1) / 2) * colW
        icon(s.key, cx - 34, rowY, 68)
        text(s.value, cx, rowY + 168, font(700, 100))
        text(s.unit || s.label.toLowerCase(), cx, rowY + 218, font(600, 40), 'center', 0.9)
      })
      y += Math.ceil(others.length / perRow) * 240 - 22
    }
    return y
  }

  /** Capa à esquerda, título, % e números empilhados à direita. */
  function drawRowTemplate() {
    const cw = 360
    const ch = cw * 1.5
    const top = 70
    drawCover(60, top, cw, ch, 22)
    const x = 60 + cw + 56
    const colW = W - x - 60
    let y = top + 60
    for (const line of wrap(o.book.title, colW, font(700, 50), 2)) {
      text(line, x, y, font(700, 50), 'left')
      y += 60
    }
    if (progress) {
      y += 110
      text(progress.value, x, y, font(700, 130), 'left')
      y += 52
      text(progress.phrase, x, y, font(600, 36), 'left', 0.9)
      y += 34
      bar(x, y, colW, 14, Number.parseInt(progress.value))
      y += 14
    }
    y += 30
    for (const s of others) {
      y += 84
      icon(s.key, x, y - 50, 52)
      text(s.value, x + 74, y, font(700, 62), 'left')
      ctx.font = font(700, 62)
      text(s.phrase, x + 74 + ctx.measureText(s.value).width + 14, y, font(600, 34), 'left', 0.9)
    }
    return Math.max(y, top + ch)
  }

  /** Sem capa: título e cada número com o nome em cima, como o resumo de corrida. */
  function drawNumbersTemplate() {
    let y = 110
    for (const line of wrap(o.book.title, 940, font(700, 56), 2)) {
      text(line, W / 2, y, font(700, 56))
      y += 68
    }
    y += 10
    for (const s of shown) {
      y += 100
      text(s.label, W / 2, y, font(600, 40), 'center', 0.85)
      y += 150
      const unitW = s.unit ? 16 + measure(s.unit, font(600, 54)) : 0
      const valueW = measure(s.value, font(700, 150))
      const start = W / 2 - (valueW + unitW) / 2
      text(s.value, start, y, font(700, 150), 'left')
      if (s.unit) text(s.unit, start + valueW + 16, y, font(600, 54), 'left', 0.9)
      if (s.key === 'progress') {
        y += 44
        bar((W - 560) / 2, y, 560, 16, Number.parseInt(s.value))
        y += 16
      }
    }
    return y
  }

  function measure(t: string, f: string) {
    ctx.font = f
    return ctx.measureText(t).width
  }

  function bar(x: number, y: number, w: number, h: number, pct: number) {
    withShadow(14, () => {
      ctx.globalAlpha = 0.35
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, h / 2)
      ctx.fill()
    })
    if (pct > 0) {
      ctx.beginPath()
      ctx.roundRect(x, y, Math.max(w * Math.min(pct, 100) / 100, h), h, h / 2)
      ctx.fill()
    }
  }

  function icon(key: StatKey, x: number, y: number, size: number) {
    if (key === 'progress') return
    withShadow(14, () => {
      ctx.translate(x, y)
      ctx.scale(size / 24, size / 24)
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (const d of ICONS[key]) ctx.stroke(new Path2D(d))
    })
  }

  function drawCover(x: number, y: number, w: number, h: number, r: number) {
    // sombra embaixo da capa, puxada pra baixo como um livro apoiado
    ctx.save()
    ctx.shadowColor = token('--sticker-shadow-dark')
    ctx.shadowBlur = 60
    ctx.shadowOffsetY = 24
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = o.book.spine_color ?? colorFor(o.book.title)
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.clip()
    if (o.cover) {
      // object-fit: cover
      const img = o.cover
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
      const iw = img.naturalWidth * scale
      const ih = img.naturalHeight * scale
      ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
    } else {
      // capa gerada do app (BookCover sem imagem): cor do livro e título
      const bg = o.book.spine_color ?? colorFor(o.book.title)
      const ink = inkOn(bg)
      ctx.fillStyle = ink === 'white' ? token('--on-dark') : token('--ink-dark')
      ctx.textAlign = 'left'
      let ty = y + h * 0.06 + w * 0.14
      for (const line of wrap(o.book.title, w * 0.84, font(700, Math.round(w * 0.14)), 4)) {
        ctx.font = font(700, Math.round(w * 0.14))
        ctx.fillText(line, x + w * 0.08, ty)
        ty += w * 0.17
      }
    }
    ctx.restore()
    ctx.fillStyle = color
  }

  function wrap(t: string, width: number, f: string, max: number) {
    return wrapLines(ctx, t, width, f, max)
  }
}

/** Quebra em linhas que cabem em `width`; a última leva "…" se sobrar texto. Respeita as quebras de linha do texto. */
export function wrapLines(ctx: CanvasRenderingContext2D, t: string, width: number, f: string, max: number) {
  ctx.font = f
  const lines: string[] = []
  for (const paragraph of t.split(/\n+/)) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (ctx.measureText(next).width <= width || !line) line = next
      else {
        lines.push(line)
        line = word
      }
    }
    if (line) lines.push(line)
  }
  if (lines.length <= max) return lines
  let last = lines[max - 1]
  while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1)
  return [...lines.slice(0, max - 1), `${last.trimEnd()}…`]
}

/**
 * Capa que o canvas pode desenhar e exportar. Google Books não manda CORS (o canvas ficaria "tainted"),
 * então capa de fora passa pelo /api/capa (mesma origem). Sem ela: null e o adesivo usa a capa gerada.
 */
export async function loadCover(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return null
  const own = url.startsWith(location.origin) || url.includes('.supabase.co/')
  const tries = own ? [url] : [`/api/capa?u=${encodeURIComponent(url)}`, url]
  for (const src of tries) {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = src
    try {
      await img.decode()
      return img
    } catch {
      // tenta o próximo
    }
  }
  return null
}

let logoImage: Promise<HTMLImageElement | null> | undefined
/** A Amelie do app (mesma origem, então o canvas não fica "tainted"). null se não carregar. */
export const loadLogo = () =>
  (logoImage ??= (async () => {
    const img = new Image()
    img.src = '/amelie.png'
    return img.decode().then(() => img, () => null)
  })())

export const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('adesivo vazio'))), 'image/png'))
