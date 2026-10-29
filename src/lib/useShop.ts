import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { formatDay, today } from './day'
import { db } from './db'
import { loadShop, type ShopMe } from './shop'

/** O último `shop_me` (guardado no Dexie), atualizado ao abrir e ao voltar para o app. Offline, fica o último. */
export function useShopMe(): ShopMe | undefined {
  const cached = useLiveQuery(() => db.meta.get('shop'), [])
  useEffect(() => {
    // já traz a loja inteira: tocar no card abre a loja pronta. Sem rede, fica o último
    const refresh = () => void loadShop().catch(() => {})
    refresh()
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
  return cached ? (JSON.parse(cached.value) as ShopMe) : undefined
}

/** Dia (no fuso do perfil) de um horário do servidor, por extenso curto: "28 de out". */
export function useDayOf() {
  const timezone = useLiveQuery(() => db.profiles.toCollection().first(), [])?.timezone ?? 'America/Sao_Paulo'
  return (iso: string) => formatDay(today(timezone, new Date(iso)))
}

/** Dado do servidor (só a lojinha usa): carrega ao montar e de novo com `reload`. Um erro não apaga o que já veio. */
export function useRemote<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: string }>({})
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    load().then(
      (data) => alive && setState({ data }),
      (e: Error) => alive && setState((s) => ({ ...s, error: e.message })),
    )
    return () => {
      alive = false
    }
  }, [tick]) // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: () => setTick((t) => t + 1) }
}
