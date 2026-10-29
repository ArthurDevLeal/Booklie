// Função da Vercel: devolve a capa de um livro pela mesma origem do app, para o adesivo (src/lib/sticker.ts)
// poder desenhar e exportar o PNG. Google Books não manda CORS, então o canvas não pode usar a imagem direto.
// Só repassa imagem dos sites de capa que o app usa: não é um proxy aberto.

const HOSTS = ['books.google.com', 'covers.openlibrary.org', 'archive.org', 'books.googleusercontent.com']
const MAX_BYTES = 5 * 1024 * 1024

export const allowedHost = (host: string) => HOSTS.some((h) => host === h || host.endsWith(`.${h}`))

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('u')
  let target: URL
  try {
    target = new URL(raw ?? '')
  } catch {
    return new Response('endereço inválido', { status: 400 })
  }
  if (target.protocol !== 'https:' || !allowedHost(target.hostname)) return new Response('site não permitido', { status: 403 })

  // segue os redirecionamentos à mão: cada salto precisa continuar num site permitido (Open Library vai até o archive.org)
  let res: Response | undefined
  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(target, { redirect: 'manual', signal: AbortSignal.timeout(8000) })
    const next = res.headers.get('location')
    if (res.status < 300 || res.status >= 400 || !next) break
    target = new URL(next, target)
    if (target.protocol !== 'https:' || !allowedHost(target.hostname)) return new Response('site não permitido', { status: 403 })
  }
  const type = res?.headers.get('content-type') ?? ''
  if (!res?.ok || !type.startsWith('image/')) return new Response('capa não encontrada', { status: 404 })
  const body = await res.arrayBuffer()
  if (body.byteLength > MAX_BYTES) return new Response('capa grande demais', { status: 413 })

  return new Response(body, {
    headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*' },
  })
}
