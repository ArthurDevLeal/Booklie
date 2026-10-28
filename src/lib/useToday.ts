import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { today } from './day'

/** "Hoje" no fuso do perfil, para as telas. */
// shortcut: não vira sozinho à meia-noite com a tela aberta; recalcula no próximo render
export function useToday() {
  const timezone = useLiveQuery(() => db.profiles.toCollection().first(), [])?.timezone
  return today(timezone ?? 'America/Sao_Paulo')
}
