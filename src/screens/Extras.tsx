import { Activity as ActivityIcon, BookOpen, Camera, ChevronRight, MessageCircleHeart, RefreshCw, Smartphone, Timer, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { Button } from '../components/Button'
import * as Form from '../components/Form'
import { Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { RemoteError } from '../components/ShopParts'
import { byDay, duration, type Activity } from '../lib/activity'
import { formatDay } from '../lib/day'
import { reloadAllDevices, sendNote } from '../lib/notes'
import { shrink } from '../lib/photos'
import { loadActivity } from '../lib/shop'
import { usePanel } from '../lib/usePanel'
import { useRemote, useShopMe } from '../lib/useShop'
import { useToday } from '../lib/useToday'
import { ErrorLine, useSubmit } from './ShopAdmin'

/** Extras (`/extras`): o que é só do Arthur e não é a lojinha em si (recados e a atividade dela). Só o gestor vê. */
export default function Extras() {
  const me = useShopMe()
  // painéis `recado` e `atividade`
  const panel = usePanel()
  if (!me) return null
  const shop = me.shop
  if (shop?.role !== 'manager') return <Navigate to="/" replace />

  return (
    <Screen title="Extras" back>
      <div className="mt-4 flex flex-col gap-3">
        <ExtraRow icon={MessageCircleHeart} title="Mandar recado" detail={`Texto ou foto que toca no celular de ${shop.customer_name}`} onClick={() => panel.open('recado')} />
        <ExtraRow icon={ActivityIcon} title={`Atividade de ${shop.customer_name}`} detail="Quando abriu o app, quanto leu e o timer" onClick={() => panel.open('atividade')} />
        <ExtraRow
          icon={RefreshCw}
          title="Reiniciar aparelhos"
          detail={`Recarrega o app aberto no seu celular e no de ${shop.customer_name} (pega a versão nova)`}
          onClick={() => void reloadAllDevices(shop.customer_id)}
        />
      </div>

      <Sheet open={panel.panel === 'recado'} onClose={panel.close} title="Mandar recado" subtitle={`Aparece na hora se ${shop.customer_name} estiver com o app aberto`}>
        <NoteForm recipientId={shop.customer_id} onDone={panel.close} />
      </Sheet>
      <Sheet open={panel.panel === 'atividade'} onClose={panel.close} title={`Atividade de ${shop.customer_name}`} subtitle="Últimos 30 dias">
        <ActivityLog shopId={shop.id} />
      </Sheet>
    </Screen>
  )
}

function ExtraRow({ icon: Icon, title, detail, onClick }: { icon: LucideIcon; title: string; detail: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-[22px] bg-surface p-4 text-left">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rose text-accent">
        <Icon size={18} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-semibold">{title}</span>
        <span className="text-[13px] text-ink-2">{detail}</span>
      </span>
      <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-2" />
    </button>
  )
}

const clockOf = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Dia a dia: o resumo (visitas, tempo no app, timer, páginas) e a linha do tempo, do mais novo ao mais antigo. */
function ActivityLog({ shopId }: { shopId: string }) {
  const { data, error, reload } = useRemote(() => loadActivity(shopId))
  const today = useToday()
  if (!data) return error ? <RemoteError message={error} onRetry={reload} /> : <p className="py-8 text-center text-[15px] text-ink-2">Carregando…</p>
  const days = byDay(data)
  if (!days.length) return <p className="py-8 text-center text-[15px] text-ink-2">Nada nos últimos 30 dias. A atividade aparece quando ela abrir o app.</p>
  return (
    <div className="flex flex-col gap-6">
      {days.map((d) => {
        const summary = [
          d.visits.length && `${d.visits.length} ${d.visits.length === 1 ? 'visita' : 'visitas'}`,
          d.appMinutes && `${duration(d.appMinutes)} no app`,
          d.timerMinutes && `${duration(d.timerMinutes)} de timer`,
          d.pages && `${d.pages} ${Math.abs(d.pages) === 1 ? 'página' : 'páginas'}`,
        ].filter(Boolean)
        const timeline = [
          ...d.visits.map((v) => ({ at: v.start, Icon: Smartphone, text: v.end ? `No app das ${clockOf(v.start)} às ${clockOf(v.end)}` : `Abriu às ${clockOf(v.start)}`, detail: v.end ? duration(v.minutes) : 'sem fechar' })),
          ...d.rows.map((r: Activity) =>
            r.kind === 'timer'
              ? { at: r.at, Icon: Timer, text: `Timer de ${duration(r.minutes ?? 0)}`, detail: clockOf(r.at) }
              : { at: r.at, Icon: BookOpen, text: `${r.pages! > 0 ? '' : 'Corrigiu '}${r.pages} ${Math.abs(r.pages!) === 1 ? 'página' : 'páginas'} de ${r.title}`, detail: clockOf(r.at) },
          ),
        ].sort((a, b) => b.at.localeCompare(a.at))
        return (
          <section key={d.day} aria-label={d.day === today ? 'Hoje' : formatDay(d.day)}>
            <h3 className="font-display text-lg font-bold">{d.day === today ? 'Hoje' : formatDay(d.day)}</h3>
            <p className="mb-1 text-[13px] text-ink-2">{summary.join(' · ')}</p>
            <ul className="divide-y divide-separator">
              {timeline.map(({ at, Icon, text, detail }) => (
                <li key={`${at}-${text}`} className="flex items-center gap-3 py-2.5">
                  <Icon size={18} aria-hidden className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 truncate text-[15px]">{text}</span>
                  <span className="shrink-0 text-[13px] text-ink-2 tabular-nums">{detail}</span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}


function NoteForm({ recipientId, onDone }: { recipientId: string; onDone: () => void }) {
  const [body, setBody] = useState('')
  const [photo, setPhoto] = useState<{ blob: Blob; url: string }>()
  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo])
  const { busy, error, submit } = useSubmit(async () => {
    await sendNote(recipientId, body, photo?.blob)
    onDone()
  })
  return (
    <form onSubmit={submit} className="flex flex-col gap-[18px]">
      <Form.TextArea label="Mensagem" value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={4} className="bg-bg" placeholder="Ex.: tô com saudade" />
      <div className="flex items-center gap-4">
        {photo && <img src={photo.url} alt="" className="aspect-square w-24 rounded-[16px] object-cover" />}
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-bg px-4 text-[15px] font-semibold text-ink-body has-focus-visible:outline-2 has-focus-visible:outline-rose-ink">
          <Camera size={18} aria-hidden />
          {photo ? 'Trocar foto' : 'Adicionar foto'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                const blob = await shrink(file)
                setPhoto({ blob, url: URL.createObjectURL(blob) })
              } catch {
                alert('Não consegui usar essa foto. Tente outra.')
              }
            }}
          />
        </label>
      </div>
      <p className="text-sm text-ink-2">O celular dela toca e vibra até ela tocar em "Vi!". Se o app estiver fechado, aparece quando ela abrir.</p>
      <ErrorLine message={error} />
      <Button type="submit" disabled={(!body.trim() && !photo) || busy}>
        {busy ? 'Mandando…' : 'Mandar recado'}
      </Button>
    </form>
  )
}

