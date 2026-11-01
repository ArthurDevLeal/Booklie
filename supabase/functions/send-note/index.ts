// Push do recado do Arthur (migration 0012): o app dele chama logo depois de gravar o recado, para chegar mesmo com o app dela fechado.
// Tocar na notificação abre o app, e o NoteAlert mostra o recado (busca os não vistos ao abrir).
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: string, status: number) => new Response(body, { status, headers: CORS })

const secretKeys: Record<string, string> = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')
const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKeys.default)
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return reply('method not allowed', 405)

  // verify_jwt desligado (chaves novas do Supabase): confere a sessão aqui
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  const { data: auth } = await db.auth.getUser(token)
  if (!auth.user) return reply('unauthorized', 401)

  const { id } = ((await req.json().catch(() => null)) ?? {}) as { id?: unknown }
  if (typeof id !== 'string') return reply('bad request', 400)

  // só quem mandou o recado dispara o push dele, e só enquanto ela não viu
  const { data: note } = await db.from('love_notes').select('sender_id, recipient_id, body, seen_at').eq('id', id).maybeSingle()
  if (!note || note.sender_id !== auth.user.id) return reply('not found', 404)
  if (note.seen_at) return Response.json({ sent: 0 }, { headers: CORS })

  const { data: sender } = await db.from('profiles').select('nickname').eq('id', note.sender_id).maybeSingle()
  const payload = JSON.stringify({
    title: `Recado de ${sender?.nickname || 'Arthur'} 💌`,
    body: note.body ?? 'Te mandou uma foto 📷',
  })

  const { data: subs } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', note.recipient_id)
  let sent = 0
  await Promise.all(
    (subs ?? []).map((s) =>
      webpush
        // urgência alta: o iPhone entrega na hora em vez de juntar com outras
        .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { urgency: 'high' })
        .then(() => sent++)
        .catch(async (e) => {
          // assinatura morta (app apagado, permissão retirada): some da tabela
          if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
          else console.error('push falhou', s.id, e.statusCode, e.body)
        }),
    ),
  )
  return Response.json({ sent }, { headers: CORS })
})
