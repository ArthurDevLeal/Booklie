import { supabase } from './supabase'

// iPhone só tem push no app instalado na Tela de Início (iOS 16.4+, ARCHITECTURE §8)
export const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** Horários do lembrete, de 15 em 15 min, no formato do Postgres ('21:00:00'). */
export const REMINDER_TIMES = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}:00`)

// chave VAPID pública em base64url → bytes (o Safari não aceita a string direto)
const vapidKey = () => Uint8Array.from(atob(import.meta.env.VITE_VAPID_PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/**
 * Pede a permissão (precisa vir de um toque) e grava a assinatura deste aparelho direto no Supabase.
 * Precisa de internet. Lança 'denied' se ela negar.
 */
export async function subscribePush() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('denied')
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKey() })
  const { endpoint, keys } = subscription.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert({ endpoint, p256dh: keys!.p256dh, auth: keys!.auth }, { onConflict: 'endpoint' })
  if (error) throw error
}

/**
 * Antes de sair da conta: o endpoint é único entre contas (DATA_MODEL §2, nota 6).
 * Sem internet a linha fica no servidor, mas a assinatura some do aparelho e o envio seguinte (410) a apaga.
 */
export async function unsubscribePush() {
  const subscription = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription()
  if (!subscription) return
  await supabase.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint)
  await subscription.unsubscribe()
}
