import { BUCKET } from './photos'
import { supabase } from './supabase'

/*
 * Recados do Arthur para ela (migration 0012). Exceção ao offline-first, como a lojinha: só online, direto no Supabase.
 * O app dela escuta pelo Realtime; ao voltar para o app, busca os não vistos (o iPhone derruba a conexão em segundo plano).
 */

export type LoveNote = { id: string; body: string | null; photo_path: string | null; created_at: string }

/** Manda um recado (texto e/ou foto já reduzida). */
export async function sendNote(recipientId: string, body: string, photo?: Blob) {
  const id = crypto.randomUUID()
  let photo_path: string | null = null
  if (photo) {
    const { data } = await supabase.auth.getSession()
    // mesmo bucket das capas (público, escrita só na própria pasta), nome com uuid
    photo_path = `${data.session?.user.id}/notes/${id}.jpg`
    const { error } = await supabase.storage.from(BUCKET).upload(photo_path, photo, { contentType: 'image/jpeg' })
    if (error) throw new Error(failMessage())
  }
  const { error } = await supabase.from('love_notes').insert({ id, recipient_id: recipientId, body: body.trim() || null, photo_path })
  if (error) throw new Error(failMessage())
  // push para o app fechado; se falhar, o recado já está salvo e aparece quando ela abrir
  void supabase.functions.invoke('send-note', { body: { id } }).catch(() => {})
}

const failMessage = () => (navigator.onLine ? 'Não consegui mandar o recado. Tente de novo.' : 'Sem internet. O recado precisa de conexão.')

/** Os que chegaram para mim e ainda não vi, do mais antigo ao mais novo. */
export async function loadUnseen(userId: string): Promise<LoveNote[]> {
  const { data } = await supabase
    .from('love_notes')
    .select('id, body, photo_path, created_at')
    .eq('recipient_id', userId)
    .is('seen_at', null)
    .order('created_at')
  return data ?? []
}

// o query builder do Supabase só envia quando alguém chama .then; `void markSeen()` sozinho nunca gravava
export const markSeen = async (id: string) => {
  await supabase.from('love_notes').update({ seen_at: new Date().toISOString() }).eq('id', id)
}

/** Escuta recados novos para `userId`. Devolve a função que para. */
export function listenNotes(userId: string, onNote: (note: LoveNote) => void) {
  let stopped = false
  let channel: ReturnType<typeof supabase.channel> | undefined
  // o app abre com a sessão salva antes do supabase carregar o token: sem isto o Realtime entra como anônimo e o RLS esconde os recados
  void supabase.auth.getSession().then(({ data }) => {
    if (stopped) return
    if (data.session) supabase.realtime.setAuth(data.session.access_token)
    channel = supabase
      .channel(`recados:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'love_notes', filter: `recipient_id=eq.${userId}` }, (payload) =>
        onNote(payload.new as LoveNote),
      )
      .on('broadcast', { event: 'reload' }, () => location.reload())
      .subscribe()
  })
  return () => {
    stopped = true
    if (channel) void supabase.removeChannel(channel)
  }
}

/** Reinicia o app aberto em todos os aparelhos (botão nos Extras do Arthur). */
export async function reloadAllDevices(customerId: string) {
  const { data } = await supabase.auth.getSession()
  await Promise.all(
    [customerId, data.session?.user.id].filter((id): id is string => !!id).map(async (id) => {
      // o meu próprio canal já está aberto pelo NoteAlert: reusa (abrir outro com o mesmo nome derrubaria o dele)
      const open = supabase.getChannels().find((c) => c.topic === `realtime:recados:${id}`)
      const channel = open ?? supabase.channel(`recados:${id}`)
      if (!open) await new Promise<void>((done) => channel.subscribe((status) => status === 'SUBSCRIBED' && done()))
      await channel.send({ type: 'broadcast', event: 'reload', payload: {} })
      if (!open) await supabase.removeChannel(channel)
    }),
  )
  location.reload() // o broadcast não volta para quem mandou
}
