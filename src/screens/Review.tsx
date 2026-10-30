import { useLiveQuery } from 'dexie-react-hooks'
import { Flame, Share, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { Amelie } from '../components/Amelie'
import { BookCover } from '../components/BookCover'
import { Button } from '../components/Button'
import { CountUp } from '../components/CountUp'
import { IconButton } from '../components/IconButton'
import { Stars } from '../components/Stars'
import { db } from '../lib/db'
import { reviewGoodbye } from '../lib/messages'
import { coverOf } from '../lib/photos'
import { hasReview, yearReview, type Review as ReviewData } from '../lib/review'
import { drawReviewImage } from '../lib/reviewImage'
import { toPng } from '../lib/sticker'
import { useBack } from '../lib/useBack'
import { useToday } from '../lib/useToday'

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const number = new Intl.NumberFormat('pt-BR')

// tom de cada tela: claro (tinta escura) ou vinho (texto branco)
type Tone = 'rose' | 'wine' | 'paper' | 'amber'
const TONE: Record<Tone, string> = {
  rose: 'bg-rose text-ink',
  wine: 'bg-rose-ink-strong text-on-dark',
  paper: 'bg-bg text-ink',
  amber: 'bg-amber-soft text-ink',
}
type Slide = { id: string; tone: Tone; body: ReactNode }

/** Retrospectiva (`/retrospectiva/:ano`): o ano em telas de story, tocando para avançar, e a imagem para compartilhar no fim. */
export default function Review() {
  const back = useBack()
  const today = useToday()
  const year = Number(useParams().year) || Number(today.slice(0, 4))
  const review = useLiveQuery(async () => {
    const [books, readings, logs, quotes] = await Promise.all([db.books.toArray(), db.readings.toArray(), db.reading_logs.toArray(), db.quotes.toArray()])
    return yearReview({ books, readings, logs, quotes, today }, year)
  }, [year, today])
  const [index, setIndex] = useState(0)
  if (!review) return null

  const slides = buildSlides(review)
  const slide = slides[Math.min(index, slides.length - 1)]
  const last = index >= slides.length - 1
  const go = (step: number) => setIndex((i) => Math.min(Math.max(i + step, 0), slides.length - 1))

  return (
    <main className={`fixed inset-0 flex flex-col overflow-hidden transition-colors duration-500 ${TONE[slide.tone]}`}>
      {/* barrinhas de story: quantas telas tem e onde ela está */}
      <div className="relative z-10 flex flex-col gap-3 px-4 pt-[calc(env(safe-area-inset-top)+10px)]">
        <div aria-hidden className="flex gap-1">
          {slides.map((s, i) => (
            <span key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-current/25">
              <span className={`block h-full rounded-full bg-current transition-[width] duration-300 ${i <= index ? 'w-full' : 'w-0'}`} />
            </span>
          ))}
        </div>
        <IconButton aria-label="Fechar retrospectiva" onClick={back} clear={slide.tone === 'wine'} className="self-end">
          <X size={22} aria-hidden />
        </IconButton>
      </div>

      {/* toque: terço da esquerda volta, o resto avança (como o story do Instagram) */}
      <div className="relative flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={slide.id}
            aria-live="polite"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ type: 'spring', bounce: 0, visualDuration: 0.4 }}
            className="absolute inset-0 flex flex-col justify-center px-7 pb-[calc(env(safe-area-inset-bottom)+40px)]"
          >
            {slide.body}
          </motion.section>
        </AnimatePresence>
        {!last && (
          <>
            <button type="button" aria-label="Tela anterior" onClick={() => go(-1)} disabled={index === 0} className="absolute inset-y-0 left-0 w-1/3" />
            <button type="button" aria-label="Próxima tela" onClick={() => go(1)} className="absolute inset-y-0 right-0 w-2/3" />
          </>
        )}
      </div>
    </main>
  )
}

function buildSlides(r: ReviewData): Slide[] {
  if (!hasReview(r)) {
    return [
      {
        id: 'vazio',
        tone: 'rose',
        body: (
          <Center>
            <Amelie className="size-28" />
            <Big className="text-[40px]">{r.year} ainda está em branco</Big>
            <p className="text-[17px]">Registre a primeira leitura e a sua retrospectiva começa aqui.</p>
          </Center>
        ),
      },
    ]
  }

  const slides: (Slide | false | null)[] = [
    {
      id: 'inicio',
      tone: 'rose',
      body: (
        <Center>
          <Amelie className="size-32 drop-shadow-[0_12px_24px_var(--shadow-tint)]" />
          <Big className="text-[46px]">
            Seu {r.year}
            <br />
            em livros
          </Big>
          <p className="text-[17px] text-rose-ink-strong">Toque para começar</p>
        </Center>
      ),
    },
    r.finished.length > 0 && {
      id: 'livros',
      tone: 'wine',
      body: (
        <div className="flex flex-col gap-8">
          <p className="text-xl font-semibold">Você terminou</p>
          <p className="font-display text-[120px] leading-[0.9] font-bold tabular-nums">
            <CountUp value={r.finished.length} />
          </p>
          <p className="-mt-4 font-display text-[32px] font-bold">{r.finished.length === 1 ? 'livro' : 'livros'}</p>
          <CoverFan items={r.finished.map((f) => f.book)} />
        </div>
      ),
    },
    {
      id: 'paginas',
      tone: 'paper',
      body: (
        <div className="flex flex-col gap-3">
          <p className="text-xl font-semibold text-ink-body">Foram</p>
          <p className="font-display text-[88px] leading-none font-bold tracking-[-2px] text-rose-ink-strong tabular-nums">
            <CountUp value={r.pages} format={number.format} />
          </p>
          <p className="font-display text-[30px] font-bold">páginas</p>
          <p className="mt-2 text-[19px] text-ink-body">
            em {r.daysRead} {r.daysRead === 1 ? 'dia' : 'dias'} de leitura.
          </p>
          {r.longestStreak > 1 && (
            <p className="mt-6 flex items-center gap-2 self-start rounded-full bg-amber-soft py-2 pr-4 pl-3 text-[17px] font-bold text-amber-ink">
              <Flame size={20} aria-hidden className="text-amber" />
              Maior sequência: {r.longestStreak} dias
            </p>
          )}
        </div>
      ),
    },
    r.bestMonth != null && {
      id: 'meses',
      tone: 'amber',
      body: (
        <div className="flex flex-col gap-8">
          <div>
            <p className="text-xl font-semibold text-ink-body">Seu mês mais forte foi</p>
            <Big className="mt-1 text-[52px] text-amber-ink">{MONTHS[r.bestMonth]}</Big>
            <p className="mt-1 text-[17px] text-ink-body">{number.format(r.months[r.bestMonth])} páginas</p>
          </div>
          <MonthBars months={r.months} best={r.bestMonth} />
        </div>
      ),
    },
    r.favorite && {
      id: 'favorito',
      tone: 'wine',
      body: (
        <Center>
          <p className="text-xl font-semibold">O favorito do ano</p>
          <BookCover title={r.favorite.book.title} url={coverOf(r.favorite.book)} color={r.favorite.book.spine_color} className="w-44 shadow-[0_20px_40px_var(--sticker-shadow-dark)]" />
          <Big className="text-[30px] text-balance">{r.favorite.book.title}</Big>
          <span className="rounded-full bg-surface px-3 py-1.5">
            <Stars rating={r.favorite.reading.rating!} size={20} />
          </span>
          {r.favorite.reading.review && <p className="line-clamp-3 max-w-[30ch] font-display text-[17px] italic">“{r.favorite.reading.review}”</p>}
        </Center>
      ),
    },
    (r.biggest || r.fastest || r.topAuthor) && {
      id: 'recordes',
      tone: 'rose',
      body: (
        <div className="flex flex-col gap-7">
          <Big className="text-[40px]">Recordes</Big>
          {r.biggest && <Record label="O livrão" value={r.biggest.title} note={`${number.format(r.biggest.page_count)} páginas`} />}
          {r.fastest && <Record label="Devorado mais rápido" value={r.fastest.book.title} note={r.fastest.days === 1 ? 'em 1 dia' : `em ${r.fastest.days} dias`} />}
          {r.topAuthor && <Record label="Autor do ano" value={r.topAuthor.name} note={`${r.topAuthor.books} livros`} />}
        </div>
      ),
    },
    r.quote && {
      id: 'citacao',
      tone: 'paper',
      body: (
        <div className="flex flex-col gap-5">
          <span aria-hidden className="font-display text-[120px] leading-[0.5] font-bold text-rose-ink">
            “
          </span>
          <p className="line-clamp-[9] font-display text-[26px] leading-snug font-semibold">{r.quote.quote.text}</p>
          <p className="text-[17px] font-bold text-rose-ink-strong">— {r.quote.book.title}</p>
        </div>
      ),
    },
    { id: 'fim', tone: 'rose', body: <Ending review={r} /> },
  ]
  return slides.filter((s): s is Slide => !!s)
}

function Ending({ review }: { review: ReviewData }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')

  // monta e compartilha no mesmo toque: o Safari só abre o compartilhar se for logo depois do toque, então a imagem sai rápida (canvas local)
  async function share() {
    setState('busy')
    try {
      const blob = await toPng(await drawReviewImage(review))
      const file = new File([blob], `booklie-${review.year}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name }).click()
      setState('idle')
    } catch (e) {
      setState(e instanceof DOMException && e.name === 'AbortError' ? 'idle' : 'failed')
    }
  }

  return (
    <Center>
      <Amelie className="size-24" />
      <Big className="text-[34px] text-balance">{reviewGoodbye(review.year)}</Big>
      <div className="mt-4 flex w-full flex-col gap-2">
        <Button onClick={share} disabled={state === 'busy'} className="bg-surface!">
          <Share size={20} aria-hidden />
          {state === 'busy' ? 'Montando a imagem…' : 'Compartilhar meu ano'}
        </Button>
        <p aria-live="polite" className="min-h-6 text-sm text-rose-ink-strong">
          {state === 'failed' ? 'Não deu para compartilhar. Tente de novo.' : 'Sai uma imagem no tamanho do story.'}
        </p>
      </div>
    </Center>
  )
}

const Center = ({ children }: { children: ReactNode }) => <div className="flex flex-col items-center gap-5 text-center">{children}</div>
const Big = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <h2 className={`font-display leading-[1.05] font-bold tracking-[-0.5px] ${className}`}>{children}</h2>
)

function Record({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[15px] font-semibold text-rose-ink-strong">{label}</span>
      <span className="font-display text-[26px] leading-tight font-bold text-balance">{value}</span>
      <span className="text-[15px] text-ink-body">{note}</span>
    </div>
  )
}

/** Leque de capas: até 7, uma por cima da outra, levemente giradas. */
function CoverFan({ items }: { items: { id: string; title: string; spine_color: string | null; cover_path: string | null; cover_url: string | null }[] }) {
  const shown = items.slice(-7)
  return (
    <div aria-hidden className="relative mt-2 h-[150px]">
      {shown.map((b, i) => (
        <motion.div
          key={b.id}
          initial={{ opacity: 0, y: 30, rotate: 0 }}
          animate={{ opacity: 1, y: 0, rotate: (i - (shown.length - 1) / 2) * 5 }}
          transition={{ delay: 0.15 + i * 0.07, type: 'spring', bounce: 0.25, visualDuration: 0.45 }}
          className="absolute top-0"
          style={{ left: `calc(${(i / Math.max(shown.length - 1, 1)) * 100}% - ${(i / Math.max(shown.length - 1, 1)) * 96}px)` }}
        >
          <BookCover title={b.title} url={coverOf(b)} color={b.spine_color} className="w-24 shadow-[0_12px_24px_var(--sticker-shadow-dark)]" />
        </motion.div>
      ))}
    </div>
  )
}

function MonthBars({ months, best }: { months: number[]; best: number }) {
  const max = Math.max(...months, 1)
  return (
    <div className="flex h-[180px] items-end gap-1.5">
      {months.map((m, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <motion.span
            initial={{ height: 0 }}
            animate={{ height: `${Math.max((m / max) * 100, m > 0 ? 4 : 1)}%` }}
            transition={{ delay: i * 0.04, type: 'spring', bounce: 0, visualDuration: 0.5 }}
            className={`w-full rounded-t-md ${i === best ? 'bg-amber' : 'bg-amber-ink/25'}`}
          />
          <span className={`text-[11px] uppercase ${i === best ? 'font-bold text-amber-ink' : 'text-ink-2'}`}>{MONTHS[i][0]}</span>
        </div>
      ))}
    </div>
  )
}
