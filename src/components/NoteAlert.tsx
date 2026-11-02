import { Heart } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { listenNotes, loadUnseen, markSeen, type LoveNote } from '../lib/notes'
import { photoUrl } from '../lib/photos'
import { pushSupported, subscribePush } from '../lib/push'
import { alarm, unlockAudio } from '../lib/sounds'
import { Button } from './Button'

/**
 * Recado do Arthur chegando: cobre qualquer tela (top layer, por cima até de sheet), toca e vibra até ela tocar em "Vi".
 * O iPhone só libera o som depois de um toque no app, então o primeiro toque em qualquer lugar já acorda o áudio.
 */
export function NoteAlert({ userId }: { userId: string }) {
  const [queue, setQueue] = useState<LoveNote[]>([])
  const note = queue[0]
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const add = (list: LoveNote[]) => setQueue((q) => [...q, ...list.filter((n) => !q.some((o) => o.id === n.id))])
    const catchUp = () => void loadUnseen(userId).then(add)
    catchUp()
    const stop = listenNotes(userId, (n) => add([n]))
    const onVisible = () => document.visibilityState === 'visible' && catchUp()
    document.addEventListener('visibilitychange', onVisible)
    const unlock = () => unlockAudio()
    document.addEventListener('pointerdown', unlock, { once: true })
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('pointerdown', unlock)
    }
  }, [userId])

  useEffect(() => {
    if (!note) return
    ref.current?.showPopover?.()
    const stopSound = alarm()
    buzz()
    const timer = setInterval(buzz, 700)
    return () => {
      stopSound()
      clearInterval(timer)
      navigator.vibrate?.(0)
    }
  }, [note])

  if (!note) return null

  const seen = () => {
    void markSeen(note.id) // offline: volta a aparecer na próxima abertura; inofensivo
    // o toque no "Vi!" serve de gesto para o iPhone pedir a permissão: assina este aparelho para os próximos recados chegarem com o app fechado
    // (o lembrete diário continua só com reminder_enabled)
    if (pushSupported && Notification.permission !== 'denied') void subscribePush().catch(() => {})
    setQueue((q) => q.slice(1))
  }

  return (
    <div
      ref={ref}
      popover="manual"
      role="alertdialog"
      aria-modal
      aria-labelledby="recado-titulo"
      className="fixed inset-0 z-50 m-0 flex size-full max-h-none max-w-none items-center justify-center border-0 bg-[rgb(0_0_0/0.4)] p-5"
    >
      <div className="flex w-full max-w-sm animate-[banner-in_350ms_cubic-bezier(0.32,0.72,0,1)] flex-col gap-4 rounded-[28px] bg-surface p-5 motion-reduce:animate-none">
        <h2 id="recado-titulo" className="flex items-center gap-2 font-display text-[22px] font-bold text-accent">
          <Heart size={22} aria-hidden className="animate-pulse fill-current motion-reduce:animate-none" />
          Recado pra você
        </h2>
        {note.photo_path && <img src={photoUrl(note.photo_path)} alt="Foto do recado" className="max-h-[50dvh] w-full rounded-[20px] object-cover" />}
        {note.body && <p className="text-lg leading-snug whitespace-pre-wrap text-ink-body">{note.body}</p>}
        <Button onClick={seen} data-autofocus>
          Vi!
        </Button>
      </div>
    </div>
  )
}

/**
 * Um toque do motor. O iPhone não tem navigator.vibrate; desde o iOS 18, marcar um <input switch> dá um toque
 * (truque da lib ios-haptics). shortcut: a Apple pode fechar isso numa versão nova; aí só o som fica.
 */
function buzz() {
  if ('vibrate' in navigator) return void navigator.vibrate([400, 150, 400])
  const label = document.createElement('label')
  label.style.display = 'none'
  const input = Object.assign(document.createElement('input'), { type: 'checkbox' })
  input.setAttribute('switch', '')
  label.append(input)
  document.body.append(label)
  label.click()
  label.remove()
}
