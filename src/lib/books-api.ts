// Busca de livros na Open Library e na Google Books (ARCHITECTURE §5, PRD §4.6).
// Tudo vira BookCandidate, que a tela Confirmar transforma em linha de `books`.

export type BookCandidate = {
  source: 'openlibrary' | 'googlebooks'
  sourceId: string
  title: string
  authors: string[]
  isbn13?: string
  pageCount?: number
  publisher?: string
  year?: number
  synopsis?: string
  subjects: string[]
  coverUrl?: string
}

const OL_FIELDS = 'key,title,author_name,cover_i,number_of_pages_median,isbn,first_publish_year,subject,publisher'
const GB_KEY = import.meta.env.VITE_GOOGLE_BOOKS_KEY as string | undefined

const isbn13Of = (isbns: string[] = []) => isbns.find((i) => /^97[89]\d{10}$/.test(i))

// a Open Library repete o autor com e sem acento ("Junior" e "Júnior"): fica a primeira grafia
const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
const uniqueAuthors = (names: string[] = []) => names.filter((n, i) => names.findIndex((m) => plain(m) === plain(n)) === i)

type OpenLibraryDoc = {
  key: string
  title: string
  author_name?: string[]
  cover_i?: number
  number_of_pages_median?: number
  isbn?: string[]
  first_publish_year?: number
  subject?: string[]
  publisher?: string[]
}

export function fromOpenLibrary(doc: OpenLibraryDoc): BookCandidate {
  return {
    source: 'openlibrary',
    sourceId: doc.key,
    title: doc.title,
    authors: uniqueAuthors(doc.author_name).slice(0, 3),
    isbn13: isbn13Of(doc.isbn),
    pageCount: doc.number_of_pages_median,
    publisher: doc.publisher?.[0],
    year: doc.first_publish_year,
    subjects: (doc.subject ?? []).slice(0, 8),
    // sempre pelo cover_i: a capa por ISBN tem limite de requisições (ARCHITECTURE §5)
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false` : undefined,
  }
}

type GoogleBooksItem = {
  id: string
  volumeInfo: {
    title?: string
    authors?: string[]
    publisher?: string
    publishedDate?: string
    description?: string
    pageCount?: number
    categories?: string[]
    imageLinks?: { thumbnail?: string }
    industryIdentifiers?: { type: string; identifier: string }[]
  }
}

export function fromGoogleBooks({ id, volumeInfo: v }: GoogleBooksItem): BookCandidate {
  const year = Number.parseInt(v.publishedDate ?? '', 10)
  return {
    source: 'googlebooks',
    sourceId: id,
    title: v.title ?? 'Sem título',
    authors: v.authors ?? [],
    isbn13: v.industryIdentifiers?.find((i) => i.type === 'ISBN_13')?.identifier,
    pageCount: v.pageCount || undefined,
    publisher: v.publisher,
    year: Number.isNaN(year) ? undefined : year,
    synopsis: v.description,
    subjects: v.categories ?? [],
    coverUrl: v.imageLinks?.thumbnail?.replace(/^http:/, 'https:'),
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`${res.status} em ${new URL(url).host}`)
  return res.json()
}

export async function searchOpenLibrary(term: string, signal?: AbortSignal) {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(term)}&fields=${OL_FIELDS}&limit=20&lang=pt`
  const { docs } = await getJson<{ docs: OpenLibraryDoc[] }>(url, signal)
  return docs.map(fromOpenLibrary)
}

export async function searchGoogleBooks(term: string, signal?: AbortSignal) {
  // sem chave a cota anônima (compartilhada com o mundo) vive esgotada: nem tenta
  if (!GB_KEY) return []
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(term)}&langRestrict=pt&maxResults=20&printType=books&key=${GB_KEY}`
  const { items } = await getJson<{ items?: GoogleBooksItem[] }>(url, signal)
  return (items ?? []).map(fromGoogleBooks)
}

/** Tira da Google Books o que a Open Library já mostrou (mesmo ISBN-13). */
export const withoutDuplicates = (openLibrary: BookCandidate[], google: BookCandidate[]) =>
  google.filter((g) => !g.isbn13 || !openLibrary.some((o) => o.isbn13 === g.isbn13))

/** Sinopse para um resultado que veio sem (no máximo 4 s por consulta, para não segurar o Salvar): Google Books pelo ISBN (português), senão a da obra na Open Library. */
export async function findSynopsis(book: BookCandidate): Promise<string | undefined> {
  if (book.synopsis) return book.synopsis
  try {
    if (book.isbn13 && GB_KEY) {
      const url = `https://www.googleapis.com/books/v1/volumes?q=isbn:${book.isbn13}&langRestrict=pt&key=${GB_KEY}`
      const { items } = await getJson<{ items?: GoogleBooksItem[] }>(url, AbortSignal.timeout(4000))
      const description = items?.find((i) => i.volumeInfo.description)?.volumeInfo.description
      if (description) return description
    }
    if (book.source === 'openlibrary') {
      const work = await getJson<{ description?: string | { value: string } }>(`https://openlibrary.org${book.sourceId}.json`, AbortSignal.timeout(4000))
      return typeof work.description === 'string' ? work.description : work.description?.value
    }
  } catch {
    // sem sinopse não impede de salvar; ela pode escrever depois
  }
  return undefined
}

type Owned = { title: string; authors: string[]; isbn13?: string | null }
const sameBook = (a: Owned, b: BookCandidate) =>
  (!!a.isbn13 && a.isbn13 === b.isbn13) || (plain(a.title) === plain(b.title) && plain(a.authors[0] ?? '') === plain(b.authors[0] ?? ''))

/** Junta as listas na ordem, tira repetidos e os que ela já tem (ISBN ou título + autor), até 12. */
export function pickSimilar(lists: BookCandidate[][], owned: Owned[]) {
  const picked: BookCandidate[] = []
  for (const c of lists.flat()) {
    if (picked.length === 12) break
    if (!owned.some((o) => sameBook(o, c)) && !picked.some((p) => sameBook(p, c))) picked.push(c)
  }
  return picked
}

/** Parecidos (ARCHITECTURE §5): mesmo autor e 1º assunto do livro, na Open Library. Falha só se as duas buscas falharem. */
export async function searchSimilar(book: Pick<Owned, 'authors'> & { subjects: string[] }, owned: Owned[], signal?: AbortSignal) {
  const queries = [book.authors[0] && `author:"${book.authors[0]}"`, book.subjects[0] && `subject:"${book.subjects[0]}"`].filter((q): q is string => !!q)
  const results = await Promise.allSettled(queries.map((q) => searchOpenLibrary(q, signal)))
  if (results.length && results.every((r) => r.status === 'rejected')) throw results[0].reason
  return pickSimilar(results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])), owned)
}
