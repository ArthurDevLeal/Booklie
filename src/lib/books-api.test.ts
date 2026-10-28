import { describe, expect, it } from 'vitest'
import { fromGoogleBooks, fromOpenLibrary, pickSimilar, withoutDuplicates } from './books-api'

// Exemplos reais (resumidos) das duas APIs, buscando "torto arado".
const openLibraryDoc = {
  key: '/works/OL24141556W',
  title: 'Torto Arado',
  author_name: ['Itamar Vieira Junior', 'Itamar Vieira Júnior'],
  cover_i: 12369648,
  number_of_pages_median: 280,
  isbn: ['1839766409', '9781839766428'],
  first_publish_year: 2019,
  subject: ['Magic realism (Literature)'],
  publisher: ['Todavia', 'Verso Books'],
}

const googleItem = {
  id: 'abc123',
  volumeInfo: {
    title: 'Torto arado',
    authors: ['Itamar Vieira Junior'],
    publisher: 'Todavia',
    publishedDate: '2019-08-05',
    description: 'Nas profundezas do sertão baiano...',
    pageCount: 264,
    categories: ['Fiction'],
    imageLinks: { thumbnail: 'http://books.google.com/books/content?id=abc123&printsec=frontcover&img=1&zoom=1' },
    industryIdentifiers: [
      { type: 'ISBN_10', identifier: '6580309318' },
      { type: 'ISBN_13', identifier: '9786580309313' },
    ],
  },
}

describe('books-api', () => {
  it('Open Library vira BookCandidate com capa pelo cover_i e ISBN-13', () => {
    expect(fromOpenLibrary(openLibraryDoc)).toEqual({
      source: 'openlibrary',
      sourceId: '/works/OL24141556W',
      title: 'Torto Arado',
      authors: ['Itamar Vieira Junior'],
      isbn13: '9781839766428',
      pageCount: 280,
      publisher: 'Todavia',
      year: 2019,
      subjects: ['Magic realism (Literature)'],
      coverUrl: 'https://covers.openlibrary.org/b/id/12369648-L.jpg?default=false',
    })
  })

  it('Open Library sem capa, ISBN ou páginas', () => {
    const c = fromOpenLibrary({ key: '/works/X', title: 'Sem nada' })
    expect(c).toMatchObject({ authors: [], subjects: [], coverUrl: undefined, isbn13: undefined, pageCount: undefined })
  })

  it('Google Books vira BookCandidate com capa https e ano', () => {
    expect(fromGoogleBooks(googleItem)).toMatchObject({
      source: 'googlebooks',
      sourceId: 'abc123',
      isbn13: '9786580309313',
      pageCount: 264,
      year: 2019,
      synopsis: 'Nas profundezas do sertão baiano...',
      coverUrl: 'https://books.google.com/books/content?id=abc123&printsec=frontcover&img=1&zoom=1',
    })
  })

  it('Google Books sem data, páginas zeradas e sem capa', () => {
    const c = fromGoogleBooks({ id: 'x', volumeInfo: { title: 'Y', pageCount: 0 } })
    expect(c).toMatchObject({ year: undefined, pageCount: undefined, coverUrl: undefined, authors: [] })
  })

  it('tira da Google Books o mesmo ISBN-13 que já veio da Open Library', () => {
    const ol = [fromOpenLibrary({ ...openLibraryDoc, isbn: ['9786580309313'] })]
    const gb = [fromGoogleBooks(googleItem), fromGoogleBooks({ id: 'z', volumeInfo: { title: 'Sem ISBN' } })]
    expect(withoutDuplicates(ol, gb).map((b) => b.sourceId)).toEqual(['z'])
  })
})

describe('pickSimilar (Parecidos)', () => {
  const c = (title: string, author: string, isbn13?: string) => ({ source: 'openlibrary' as const, sourceId: title, title, authors: [author], isbn13, subjects: [] })

  it('tira os que ela já tem (ISBN ou título + autor sem acento), repetidos entre listas, e para em 12', () => {
    const owned = [{ title: 'Dom Casmurro', authors: ['Machado de Assis'], isbn13: null }, { title: 'X', authors: [], isbn13: '9780000000001' }]
    const byAuthor = [c('dom casmurro', 'Machado de Assís'), c('Memórias Póstumas', 'Machado de Assis'), c('Outro', 'Fulano', '9780000000001')]
    const bySubject = [c('Memórias Póstumas', 'Machado de Assis'), ...Array.from({ length: 20 }, (_, i) => c(`Livro ${i}`, 'Autor'))]
    const picked = pickSimilar([byAuthor, bySubject], owned)
    expect(picked.map((p) => p.title).slice(0, 2)).toEqual(['Memórias Póstumas', 'Livro 0'])
    expect(picked).toHaveLength(12)
  })
})
