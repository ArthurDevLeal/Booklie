import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { BookCover } from '../components/BookCover'
import { IconButton } from '../components/IconButton'
import { useBack } from '../lib/useBack'
import { searchGoogleBooks, searchOpenLibrary, withoutDuplicates, type BookCandidate } from '../lib/books-api'
import { db } from '../lib/db'

type Result = { term: string; openLibrary: BookCandidate[]; google: BookCandidate[]; failed: boolean }

export default function AddBook() {
  const navigate = useNavigate()
  const nickname = useLiveQuery(() => db.profiles.toCollection().first(), [])?.nickname ?? 'Poquela'
  const [term, setTerm] = useState('')
  const [result, setResult] = useState<Result>()
  const q = term.trim()

  // PRD §4.6: as duas fontes juntas, 400 ms depois de parar de digitar, a partir de 3 letras
  useEffect(() => {
    if (q.length < 3) return
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      const [ol, gb] = await Promise.allSettled([searchOpenLibrary(q, ctrl.signal), searchGoogleBooks(q, ctrl.signal)])
      if (ctrl.signal.aborted) return
      const openLibrary = ol.status === 'fulfilled' ? ol.value : []
      const google = gb.status === 'fulfilled' ? withoutDuplicates(openLibrary, gb.value) : []
      setResult({ term: q, openLibrary, google, failed: ol.status === 'rejected' && !google.length })
    }, 400)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [q])

  const state =
    q.length < 3 ? 'hint'
    : result?.term !== q ? 'loading'
    : result.failed ? 'offline'
    : !result.openLibrary.length && !result.google.length ? 'empty'
    : 'results'

  const back = useBack()

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+120px)]">
      <div className="flex items-center gap-2.5">
        <IconButton aria-label="Voltar" onClick={back}>
          <ChevronLeft size={24} aria-hidden />
        </IconButton>
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-separator bg-surface pr-2 pl-3.5 shadow-[0_6px_18px_var(--shadow-tint)]">
          <Search size={18} className="shrink-0 text-ink-2" aria-hidden />
          <span className="sr-only">Buscar livro</span>
          <input
            type="search"
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Título, autor ou ISBN"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
          />
          {term && (
            <button type="button" aria-label="Limpar busca" onClick={() => setTerm('')} className="flex size-6 items-center justify-center rounded-full bg-separator text-ink-body">
              <X size={12} strokeWidth={3} aria-hidden />
            </button>
          )}
        </label>
      </div>

      {/* leitor de tela ouve só o resumo, não a lista inteira */}
      <p role="status" className="sr-only">
        {state === 'loading' ? 'Buscando livros…'
          : state === 'results' ? `${result!.openLibrary.length + result!.google.length} resultados`
          : state === 'empty' ? 'Nenhum resultado'
          : state === 'offline' ? 'Sem conexão'
          : ''}
      </p>

      <div className="mt-5">
        {state === 'hint' && <p className="text-[15px] text-ink-2">Digite pelo menos 3 letras do título, do autor ou o ISBN.</p>}
        {state === 'loading' && (
          <div aria-hidden className="flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3.5 py-3">
                <div className="h-[72px] w-12 animate-pulse rounded-sm bg-surface-2" />
                <div className="flex flex-1 flex-col gap-2">
                  <div className="h-4 w-3/4 animate-pulse rounded-full bg-surface-2" />
                  <div className="h-3 w-1/2 animate-pulse rounded-full bg-surface-2" />
                </div>
              </div>
            ))}
          </div>
        )}
        {state === 'offline' && <p className="text-[15px] text-ink-body">Sem conexão. Tente de novo ou cadastre manualmente.</p>}
        {state === 'empty' && (
          <div className="flex flex-col items-center gap-3 pt-6 text-center">
            <img src="/amelie.png" alt="" className="size-20 rounded-full object-cover" />
            <p className="text-[17px] text-ink-body">Não achei esse, {nickname}.</p>
          </div>
        )}
        {state === 'results' && (
          <div className="flex flex-col gap-5">
            <Section name="Na Open Library" books={result!.openLibrary} onPick={(b) => navigate('/adicionar/confirmar', { state: b })} />
            <Section name="No Google Books" books={result!.google} onPick={(b) => navigate('/adicionar/confirmar', { state: b })} />
          </div>
        )}
      </div>

      <div className="glass fixed inset-x-4 bottom-[max(16px,calc(env(safe-area-inset-bottom)-4px))] flex items-center gap-3 rounded-lg px-4 py-3.5">
        <img src="/amelie.png" alt="" className="size-[42px] rounded-full object-cover" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">Não achou o seu?</p>
          <p className="text-[13px] text-ink-2">Cadastre com os dados do seu exemplar</p>
        </div>
        <Link to="/adicionar/confirmar" className="flex h-[38px] items-center rounded-full bg-rose px-4 text-[15px] font-bold text-rose-ink-strong">
          Cadastrar
        </Link>
      </div>
    </main>
  )
}

function Section({ name, books, onPick }: { name: string; books: BookCandidate[]; onPick: (b: BookCandidate) => void }) {
  if (!books.length) return null
  return (
    <section>
      <h2 className="mb-1 font-display text-lg font-bold text-ink-body">{name}</h2>
      <ul>
        {books.map((b) => (
          <li key={b.sourceId}>
            <button type="button" onClick={() => onPick(b)} className="flex w-full items-center gap-3.5 py-3 text-left">
              <BookCover title={b.title} url={b.coverUrl} className="w-12" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[17px] font-semibold">{b.title}</span>
                <span className="truncate text-sm text-ink-2">{[b.authors[0], b.year].filter(Boolean).join(', ')}</span>
              </span>
              {b.pageCount && <span className="shrink-0 text-sm text-ink-2">{b.pageCount} págs</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
