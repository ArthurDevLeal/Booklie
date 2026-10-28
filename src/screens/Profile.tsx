import { useLiveQuery } from 'dexie-react-hooks'
import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Amelie } from '../components/Amelie'
import * as Form from '../components/Form'
import { db, save, type Profile as ProfileRow } from '../lib/db'
import { signOut } from '../lib/sync'
import { clip } from '../lib/text'

// fusos do aparelho (Safari 15.4+); sem a API, pelo menos o padrão
const ZONES: string[] = Intl.supportedValuesOf?.('timeZone') ?? ['America/Sao_Paulo']
const zoneLabel = (zone: string) => zone.split('/').at(-1)!.replaceAll('_', ' ')

/** Perfil (SCREENS §9, canvas "Perfil"). O lembrete diário entra com o push (v1.1). */
export default function Profile() {
  const profile = useLiveQuery(() => db.profiles.toCollection().first(), [])
  return (
    <main className="relative flex flex-col gap-[22px] px-5 pt-[calc(env(safe-area-inset-top)+20px)]">
      <div aria-hidden className="absolute -top-20 left-1/2 h-[260px] w-[300px] -translate-x-1/2 rounded-full bg-rose/75 blur-[60px]" />
      <div className="relative flex flex-col items-center gap-2.5 pt-1.5">
        <Amelie className="size-[104px] shadow-[0_0_0_4px_var(--surface),0_16px_36px_var(--shadow-tint)]" />
        <h1 className="font-display text-[30px] font-bold">{profile?.nickname ?? 'Poquela'}</h1>
        <p className="-mt-1.5 text-sm text-ink-2">Conectada com Google</p>
      </div>

      {/* key: remonta o formulário quando o perfil chega do servidor, com os valores dele */}
      {profile && <Settings key={profile.id} profile={profile} />}

      <p className="text-center font-display text-sm text-ink-2">Feito com 💗 para a Poquela · v1.0</p>
    </main>
  )
}

function Settings({ profile }: { profile: ProfileRow }) {
  const [nickname, setNickname] = useState(profile.nickname)
  const zones = ZONES.includes(profile.timezone) ? ZONES : [profile.timezone, ...ZONES]

  return (
    <>
      <Form.Group>
        <Form.Row label="Como a Amelie te chama">
          <Form.Input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            // salva ao sair do campo; vazio volta para o apelido de antes
            onBlur={() => {
              const value = clip(nickname.trim(), 40)
              if (!value) return setNickname(profile.nickname)
              if (value !== profile.nickname) void save('profiles', { ...profile, nickname: value })
            }}
            maxLength={40}
            className="text-right text-ink-2"
          />
        </Form.Row>
      </Form.Group>

      <Form.Group>
        <Form.Row label="Fuso horário">
          <Form.Select value={profile.timezone} onChange={(e) => void save('profiles', { ...profile, timezone: e.target.value })}>
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zoneLabel(zone)}
              </option>
            ))}
          </Form.Select>
        </Form.Row>
        <button type="button" onClick={signOut} className="flex h-[50px] w-full items-center gap-2.5 text-base font-semibold text-accent">
          <LogOut size={20} aria-hidden />
          Sair da conta
        </button>
      </Form.Group>
    </>
  )
}
