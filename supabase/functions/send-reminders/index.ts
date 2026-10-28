// Lembrete diário (ARCHITECTURE §8). Chamada pelo pg_cron a cada 15 min, com a secret key no header apikey.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

// Textos de docs/MESSAGES.md, "Lembrete do dia" (mudou lá, muda aqui).
const MESSAGES = [
  '{nome}, a Amelie deitou em cima de {livro} esperando você 🐶',
  'Faltam só {falta} páginas hoje, {nome}! A Amelie acredita em você 📖',
  'A Amelie tá sentadinha do lado do livro, olhando pra porta… cadê a {nome}?',
  '{falta} páginas e o foguinho 🔥 continua aceso. Bora, {nome}?',
  'Au au! (tradução: "lê um pouquinho comigo, {nome}?")',
  'A Amelie escondeu seu celular atrás de {livro}. Coincidência? Acho que não.',
  'Hoje ainda não teve leitura… a Amelie tá com aquele olhar de cachorro abandonado 🥺',
  '{nome}, só {falta} páginas! Dá pra ler antes da Amelie terminar de roer o brinquedo.',
  'A Amelie mandou avisar: o livro sente sua falta. Ela também.',
  'Cinco minutinhos de leitura, {nome}? A Amelie guarda o seu lugar no sofá 🛋️',
]
const NICKNAMES = ['Calanguda', 'Mocinho', 'Pelacunda', 'Beicuda']

type Due = { user_id: string; nickname: string; today: string; falta: number; livro: string | null }

// shortcut: sorteio sem memória da última mensagem (o servidor não guarda), dá para repetir em dias seguidos
function message(due: Due) {
  const vars: Record<string, string | number | null> = { falta: due.falta, livro: due.livro }
  const pool = MESSAGES.filter((text) => [...text.matchAll(/\{(\w+)\}/g)].every(([, name]) => name === 'nome' || vars[name] != null))
  const nome = Math.random() < 0.25 ? NICKNAMES[Math.floor(Math.random() * NICKNAMES.length)] : due.nickname
  return pool[Math.floor(Math.random() * pool.length)].replace(/\{(\w+)\}/g, (_, name: string) => String(name === 'nome' ? nome : vars[name]))
}

const secretKeys: Record<string, string> = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')
const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKeys.default)
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)

Deno.serve(async (req) => {
  // verify_jwt desligado: só a secret key do projeto passa
  if (!Object.values(secretKeys).includes(req.headers.get('apikey') ?? '')) return new Response('forbidden', { status: 403 })

  const { data: due, error } = await db.rpc('due_reminders')
  if (error) return new Response(error.message, { status: 500 })

  let sent = 0
  for (const person of due as Due[]) {
    if (person.falta > 0) {
      const { data: subs } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', person.user_id)
      const payload = JSON.stringify({ title: 'BookLie', body: message(person) })
      await Promise.all(
        (subs ?? []).map((s) =>
          webpush
            .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload)
            .then(() => sent++)
            .catch(async (e) => {
              // assinatura morta (app apagado, permissão retirada): some da tabela
              if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
              else console.error('push falhou', s.id, e.statusCode, e.body)
            }),
        ),
      )
    }
    // grava mesmo sem enviar (meta batida): não checa de novo hoje
    await db.from('profiles').update({ last_reminder_on: person.today }).eq('id', person.user_id)
  }
  return Response.json({ due: due.length, sent })
})
