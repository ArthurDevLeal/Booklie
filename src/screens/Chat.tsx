import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowUp, Check, Square, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Amelie } from '../components/Amelie'
import { BookCover } from '../components/BookCover'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { ProgressBar } from '../components/ProgressBar'
import { Sheet } from '../components/Sheet'
import { searchGoogleBooks, searchOpenLibrary, type BookCandidate } from '../lib/books-api'
import { addWantBook, argsOf, ChatError, chatContext, pendingCalls, sendChat, type AddArgs, type LogArgs, type ToolCall } from '../lib/chat'
import { today as todayIn } from '../lib/day'
import { addChatMessages, addLog, clearChat, db, type ChatMessage } from '../lib/db'
import { CHAT } from '../lib/messages'
import { coverOf } from '../lib/photos'
import { currentPage, pagesFromInput, percent } from '../lib/reading'
import { buildShelf } from '../lib/shelf'
import { usePanel } from '../lib/usePanel'

const SUGGESTIONS = ['Me recomenda um livro', 'Como tá minha meta?', 'Li 20 páginas hoje']

type Stream = { text: string; state: 'thinking' | 'streaming' | 'limit' | 'failed' }

/** Chat com a Amelie (IA), painel `chat` do Hoje. Ações viram cartões: só gravam quando ela confirma. */
export function ChatSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Amelie"
      subtitle="A conversa passa por um serviço externo"
      cover={<Amelie className="size-11 shrink-0" />}
      // com a conversa longa sobra pouco fundo para tocar fora: fechar à vista
      action={
        <IconButton aria-label="Fechar conversa" onClick={onClose} className="self-start">
          <X size={20} aria-hidden />
        </IconButton>
      }
    >
      <Chat />
    </Sheet>
  )
}

/** Altura visível de verdade: com o teclado aberto, o iPhone encolhe só o visualViewport. */
function useViewportHeight() {
  const [height, setHeight] = useState(() => window.visualViewport?.height ?? window.innerHeight)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => setHeight(vv.height)
    vv.addEventListener('resize', update)
    return () => vv.removeEventListener('resize', update)
  }, [])
  return height
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

/** Tudo de agora, lido na hora de mandar: estante e registros pelo Dexie, "hoje" no fuso do perfil. */
async function snapshot() {
  const [profile, books, readings, logs] = await Promise.all([db.profiles.toCollection().first(), db.books.toArray(), db.readings.toArray(), db.reading_logs.toArray()])
  const today = todayIn(profile?.timezone ?? 'America/Sao_Paulo')
  const live = logs.filter((l) => !l.deleted_at)
  return { context: chatContext(buildShelf(books, readings, logs), live, profile?.nickname ?? 'Poquela', today), today }
}

function Chat() {
  const messages = useLiveQuery(() => db.chat_messages.orderBy('created_at').toArray(), [])
  const nickname = useLiveQuery(() => db.profiles.toCollection().first(), [])?.nickname ?? 'Poquela'
  const [stream, setStream] = useState<Stream | null>(null)
  const [draft, setDraft] = useState('')
  const online = useOnline()
  const height = useViewportHeight()
  const list = useRef<HTMLDivElement>(null)
  const request = useRef<{ ctrl: AbortController; text: string } | null>(null)

  // fechar o painel no meio da resposta cancela o pedido; a fala dela fica com "Tentar de novo"
  useEffect(() => () => request.current?.ctrl.abort(), [])
  // cada mensagem nova (e cada pedaço da resposta) leva a conversa para o fim
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [messages?.length, stream?.text, stream?.state])

  async function run() {
    const ctrl = new AbortController()
    request.current = { ctrl, text: '' }
    setStream({ text: '', state: 'thinking' })
    try {
      const [{ context }, history] = await Promise.all([snapshot(), db.chat_messages.orderBy('created_at').toArray()])
      const reply = await sendChat(history, context, (text) => {
        request.current!.text = text
        setStream({ text, state: 'streaming' })
      }, ctrl.signal)
      await addChatMessages([{ role: 'assistant', content: reply.content, tool_calls: reply.tool_calls.length ? reply.tool_calls : undefined }])
      setStream(null)
    } catch (error) {
      if (ctrl.signal.aborted) {
        // parou no meio: o que já chegou fica na conversa
        const partial = request.current?.text.trim()
        if (partial) await addChatMessages([{ role: 'assistant', content: partial }])
        setStream(null)
      } else {
        setStream({ text: error instanceof ChatError ? error.partial : '', state: error instanceof ChatError && error.kind === 'limit' ? 'limit' : 'failed' })
      }
    } finally {
      if (request.current?.ctrl === ctrl) request.current = null
    }
  }

  async function send(text: string) {
    const content = text.trim().slice(0, 2000)
    if (!content || busy) return
    setDraft('')
    // proposta ignorada não trava a conversa: o modelo fica sabendo que ela seguiu em frente
    const ignored = pendingCalls(messages ?? []).map((c) => ({ role: 'tool' as const, content: 'Ela não respondeu a essa proposta.', tool_call_id: c.id }))
    await addChatMessages([...ignored, { role: 'user', content }])
    void run()
  }

  if (!messages) return null
  const busy = stream?.state === 'thinking' || stream?.state === 'streaming'
  const last = messages.at(-1)
  // app fechado antes da resposta: a última fala é dela e não teve volta
  const unanswered = !stream && last?.role === 'user'
  const answers = new Map(messages.filter((m) => m.tool_call_id).map((m) => [m.tool_call_id!, m.content]))

  return (
    // 90% da altura visível menos o cabeçalho do painel: o campo fica sempre acima do teclado
    <div className="-mx-5 flex flex-col" style={{ height: Math.max(height * 0.9 - 104, 260) }}>
      <div ref={list} className="flex flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-5 pb-3">
        {messages.length ? (
          <button type="button" onClick={() => void clearChat()} disabled={busy} className="self-center py-2 text-[13px] font-semibold text-accent disabled:opacity-50">
            Começar do zero
          </button>
        ) : (
          <Welcome nickname={nickname} onPick={send} disabled={!online} />
        )}
        {messages.map((m) => (
          <Message key={m.id} message={m} answers={answers} />
        ))}
        {stream && (
          <>
            {(stream.text || stream.state === 'thinking') && <Bubble from="amelie">{stream.state === 'thinking' ? <Typing /> : <Rich text={stream.text} />}</Bubble>}
            {(stream.state === 'limit' || stream.state === 'failed') && (
              <Problem text={stream.state === 'limit' ? CHAT.limit : CHAT.failed} onRetry={stream.state === 'failed' ? run : undefined} />
            )}
          </>
        )}
        {unanswered && <Problem text={CHAT.failed} onRetry={run} />}
        {!stream && online && last?.role === 'assistant' && !last.tool_calls && last.content.trim().endsWith('?') && (
          <div className="flex gap-2 self-start">
            {['Sim', 'Não'].map((r) => (
              <button key={r} type="button" onClick={() => void send(r)} className="h-9 rounded-full bg-accent-soft px-4 text-[15px] font-semibold text-rose-ink-strong active:scale-[0.96]">
                {r}
              </button>
            ))}
          </div>
        )}
      </div>

      {online ? (
        <form
          className="flex items-center gap-2 border-t border-separator px-5 pt-3"
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            void send(draft)
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={2000}
            enterKeyHint="send"
            aria-label="Mensagem para a Amelie"
            placeholder="Fala com a Amelie…"
            className="h-11 min-w-0 flex-1 rounded-full bg-surface-2 px-4 text-[17px] text-ink outline-none placeholder:text-ink-2 focus-visible:ring-2 focus-visible:ring-accent/40"
          />
          {busy ? (
            <button type="button" aria-label="Parar resposta" onClick={() => request.current?.ctrl.abort()} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink transition-transform active:scale-[0.94]">
              <Square size={16} aria-hidden className="fill-current" />
            </button>
          ) : (
            <button type="submit" aria-label="Enviar" disabled={!draft.trim()} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-rose text-rose-ink-strong shadow-[inset_0_1px_0_var(--glass-shine),0_6px_16px_var(--shadow-tint)] transition-[scale,opacity] active:scale-[0.94] disabled:opacity-45">
              <ArrowUp size={22} strokeWidth={2.5} aria-hidden />
            </button>
          )}
        </form>
      ) : (
        <p role="status" className="border-t border-separator px-5 pt-3 text-center text-[15px] text-ink-2">
          {CHAT.offline}
        </p>
      )}
    </div>
  )
}

function Welcome({ nickname, onPick, disabled }: { nickname: string; onPick: (text: string) => void; disabled: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <p className="max-w-[30ch] text-[17px] text-ink-body">{CHAT.hello(nickname)}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" disabled={disabled} onClick={() => onPick(s)} className="h-10 rounded-full bg-accent-soft px-4 text-[15px] font-semibold text-rose-ink-strong transition-[scale,opacity] active:scale-[0.96] disabled:opacity-50">
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

function Message({ message: m, answers }: { message: ChatMessage; answers: Map<string, string> }) {
  if (m.role === 'tool') return null
  return (
    <>
      {m.content.trim() && (
        <Bubble from={m.role === 'user' ? 'me' : 'amelie'}>
          <Rich text={m.content} />
        </Bubble>
      )}
      {m.tool_calls?.map((call) => (
        <ActionCard key={call.id} call={call} answer={answers.get(call.id)} />
      ))}
    </>
  )
}

function Bubble({ from, children }: { from: 'me' | 'amelie'; children: ReactNode }) {
  return (
    <div
      className={`max-w-[82%] rounded-[20px] px-3.5 py-2.5 text-base leading-snug whitespace-pre-wrap break-words ${
        from === 'me' ? 'self-end rounded-br-md bg-rose text-ink' : 'self-start rounded-bl-md bg-surface-2 text-ink'
      }`}
    >
      {children}
    </div>
  )
}

/** Só o **negrito** do markdown vira negrito; o *itálico* perde os asteriscos (a Quicksand não tem itálico). */
function Rich({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part.replace(/\*([^*\n]+)\*/g, '$1')))
}

function Typing() {
  return (
    <span role="status" aria-label="A Amelie está escrevendo" className="flex h-[22px] items-center gap-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          aria-hidden
          className="size-2 rounded-full bg-ink-2"
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.18, ease: 'easeInOut' }}
        />
      ))}
    </span>
  )
}

function Problem({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-0.5 self-start">
      <p className="max-w-[82%] text-[15px] text-amber-ink">{text}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="py-2 text-[15px] font-semibold text-accent">
          Tentar de novo
        </button>
      )}
    </div>
  )
}

// ===== cartões de ação =====

const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

const answer = (call: ToolCall, content: string) => addChatMessages([{ role: 'tool', content, tool_call_id: call.id }])

function ActionCard({ call, answer: done }: { call: ToolCall; answer?: string }) {
  if (done !== undefined) return <Resolved text={done} />
  if (call.function.name === 'registrar_leitura') return <LogCard call={call} />
  if (call.function.name === 'adicionar_quero_ler') return <AddCard call={call} />
  return null
}

/** Ação já respondida: uma linha discreta no lugar do cartão. */
function Resolved({ text }: { text: string }) {
  const ok = !/não respondeu|dispensou|não deu|não achou/i.test(text)
  return (
    <p className="flex items-center gap-1.5 self-start text-[13px] text-ink-2">
      {ok && <Check size={15} aria-hidden className="text-green-ink" />}
      {ok ? text : 'Proposta deixada de lado'}
    </p>
  )
}

function TextAction({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`h-10 text-[15px] font-semibold text-accent active:opacity-60 ${className}`} {...props} />
}

function Card({ cover, children }: { cover?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex w-[88%] gap-3 self-start rounded-[22px] bg-bg p-3.5 shadow-[0_8px_24px_var(--shadow-tint)]">
      {cover}
      <div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
    </div>
  )
}

function LogCard({ call }: { call: ToolCall }) {
  const panel = usePanel()
  const args = argsOf<LogArgs>(call)
  const item = useLiveQuery(async () => {
    const [book, readings, logs] = await Promise.all([db.books.get(args.livro_id ?? ''), db.readings.where('book_id').equals(args.livro_id ?? '').toArray(), db.reading_logs.toArray()])
    const reading = readings.find((r) => !r.deleted_at && r.status === 'reading')
    if (!book || book.deleted_at || !reading) return null
    return { book, reading, logs: logs.filter((l) => l.reading_id === reading.id) }
  }, [args.livro_id])
  const [saving, setSaving] = useState(false)
  if (item === undefined) return null

  if (!item) {
    return (
      <Card>
        <p className="text-[15px] text-ink-body">Não achei esse livro em Lendo agora.</p>
        <TextAction className="self-start" onClick={() => answer(call, 'Não deu: o livro não está em Lendo agora.')}>
          Ok
        </TextAction>
      </Card>
    )
  }

  const { book, reading, logs } = item
  const page = currentPage(book.page_count, logs)
  const result = Number.isInteger(args.paginas) ? pagesFromInput(args.modo === 'estou_na_pagina' ? 'at' : 'read', args.paginas!, page, book.page_count) : null
  const cover = <BookCover title={book.title} url={coverOf(book)} color={book.spine_color} className="w-12 shrink-0 self-start" />

  if (!result) {
    return (
      <Card cover={cover}>
        <p className="text-[15px] text-ink-body">
          Não dá para registrar isso em <strong className="text-ink">{book.title}</strong>: você está na página {page} de {book.page_count}.
        </p>
        <TextAction className="self-start" onClick={() => answer(call, `Não deu: a página ficaria fora do livro (ela está na ${page} de ${book.page_count}).`)}>
          Ok
        </TextAction>
      </Card>
    )
  }

  const pct = percent(result.page, book.page_count)
  return (
    <Card cover={cover}>
      <div>
        <p className="font-display text-[17px] leading-tight font-bold">
          {result.pages > 0 ? `Registrar ${result.pages} ${result.pages === 1 ? 'página' : 'páginas'}` : `Voltar para a página ${result.page}`}
        </p>
        <p className="mt-0.5 truncate text-sm text-ink-2">{book.title}</p>
      </div>
      <div className="flex flex-col gap-1">
        <ProgressBar value={pct} />
        <p className="text-[13px] text-ink-2 tabular-nums">
          Página {page} → {result.page} de {book.page_count} ({pct}%)
        </p>
      </div>
      <Button
        variant="compact"
        disabled={saving}
        onClick={async () => {
          setSaving(true)
          const today = todayIn((await db.profiles.toCollection().first())?.timezone ?? 'America/Sao_Paulo')
          await addLog(reading, result.pages, today)
          await answer(call, `Registrado: agora na página ${result.page} de ${book.page_count} (${pct}%).`)
          // chegou na última página: o mesmo "Terminou?" do Registrar
          if (result.page === book.page_count) panel.open('terminou', { params: { livro: book.id } })
        }}
      >
        Registrar
      </Button>
      <TextAction className="self-center" onClick={() => answer(call, 'Ela dispensou.')}>
        Agora não
      </TextAction>
    </Card>
  )
}

function AddCard({ call }: { call: ToolCall }) {
  const navigate = useNavigate()
  const args = argsOf<AddArgs>(call)
  const title = args.titulo ?? ''
  const term = [args.titulo, args.autor].filter(Boolean).join(' ')
  // undefined = buscando; null = nada encontrado
  const [found, setFound] = useState<BookCandidate | null>()
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    Promise.allSettled([searchOpenLibrary(term, ctrl.signal), searchGoogleBooks(term, ctrl.signal)]).then(([ol, gb]) => {
      if (ctrl.signal.aborted) return
      const all = [...(ol.status === 'fulfilled' ? ol.value : []), ...(gb.status === 'fulfilled' ? gb.value : [])]
      // a edição com o título que a Amelie disse (em português) antes do primeiro resultado, que costuma ser o original
      const want = plain(title)
      setFound(all.find((c) => plain(c.title) === want) ?? all.find((c) => plain(c.title).includes(want)) ?? all[0] ?? null)
    })
    return () => ctrl.abort()
  }, [term, title])

  const searchMyself = async () => {
    await answer(call, 'Ela foi procurar o livro na busca.')
    navigate('/adicionar', { state: { term } })
  }

  if (found === undefined) {
    return (
      <Card cover={<div className="aspect-[2/3] w-12 shrink-0 animate-pulse self-start rounded-sm bg-surface-2 motion-reduce:animate-none" />}>
        <p className="text-[15px] text-ink-2">Procurando {args.titulo ?? 'o livro'}…</p>
      </Card>
    )
  }

  if (!found) {
    return (
      <Card>
        <p className="text-[15px] text-ink-body">Não achei {args.titulo ? <strong className="text-ink">{args.titulo}</strong> : 'esse livro'} na busca.</p>
        <div className="flex justify-between">
          <TextAction onClick={searchMyself}>
            Procurar eu mesma
          </TextAction>
          <TextAction onClick={() => answer(call, 'Não deu: ela não achou o livro.')}>
            Agora não
          </TextAction>
        </div>
      </Card>
    )
  }

  return (
    <Card cover={<BookCover title={found.title} url={found.coverUrl} className="w-14 shrink-0 self-start" />}>
      <div>
        <p className="line-clamp-2 font-display text-[17px] leading-tight font-bold">{found.title}</p>
        <p className="mt-0.5 truncate text-sm text-ink-2">{found.authors.join(', ') || 'Autor desconhecido'}</p>
        {found.pageCount && <p className="text-[13px] text-ink-2">{found.pageCount} páginas</p>}
      </div>
      <Button
        variant="compact"
        disabled={saving}
        onClick={async () => {
          setSaving(true)
          const bookId = await addWantBook(found).catch((error) => {
            console.error('não salvou o livro do chat', error)
            return null
          })
          if (!bookId) {
            // sem número de páginas não dá para salvar direto: o Confirmar pede
            await answer(call, `Ela abriu a tela para adicionar ${found.title} em Quero ler.`)
            return navigate('/adicionar/confirmar', { state: { ...found, status: 'want' } })
          }
          // já salvo: fica na conversa (abrir o livro por trás embaralhava o voltar e o fechar do chat)
          await answer(call, `Adicionado em Quero ler: ${found.title}.`)
        }}
      >
        {saving ? 'Adicionando…' : 'Adicionar em Quero ler'}
      </Button>
      <div className="flex justify-between">
        <TextAction onClick={searchMyself}>
          Não é esse
        </TextAction>
        <TextAction onClick={() => answer(call, 'Ela dispensou.')}>
          Agora não
        </TextAction>
      </div>
    </Card>
  )
}
