import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { earned, type AchievementData } from './achievements'
import { db } from './db'
import { firstRewardCheer, rewardCheer } from './messages'
import { claimReward, type ShopMe } from './shop'
import { useToday } from './useToday'

/** Tudo que selos e desafios olham, direto do Dexie. */
export function useAchievementData(): AchievementData | undefined {
  const today = useToday()
  return useLiveQuery(async () => {
    const [books, readings, logs, quotes, collections, profile] = await Promise.all([
      db.books.toArray(),
      db.readings.toArray(),
      db.reading_logs.toArray(),
      db.quotes.toArray(),
      db.collections.toArray(),
      db.profiles.toCollection().first(),
    ])
    return { books, readings, logs, quotes, collections, profile, today }
  }, [today])
}

/**
 * Fica no App: quando algo novo é conquistado, comemora uma vez e pede os biscoitinhos ao servidor.
 * Marca em `meta`: `visto:{chave}` (já comemorou) e `pago:{chave}` (o servidor já respondeu). Sem rede, tenta de novo na próxima mudança.
 * Na primeira vez no aparelho tudo que já existia conta como visto: não chove confete pelo passado.
 */
export function useRewardWatcher() {
  const data = useAchievementData()
  const shop = useLiveQuery(() => db.meta.get('shop'), [])
  const [cheer, setCheer] = useState<string | null>(null)
  const running = useRef(false)

  const list = data ? earned(data) : undefined
  const customer = shop ? (JSON.parse(shop.value) as ShopMe).shop?.role === 'customer' : false
  const signature = JSON.stringify([list?.map((e) => e.key), customer])

  useEffect(() => {
    if (!list || running.current) return
    running.current = true
    void (async () => {
      const marks = new Set((await db.meta.where('key').startsWith('visto:').or('key').startsWith('pago:').primaryKeys()) as string[])
      const first = !(await db.meta.get('conquistas:inicio'))
      const fresh = list.filter((e) => !marks.has(`visto:${e.key}`))
      await db.meta.bulkPut([...fresh.map((e) => ({ key: `visto:${e.key}`, value: '1' })), { key: 'conquistas:inicio', value: '1' }])

      let points = 0
      if (customer && navigator.onLine) {
        for (const e of list.filter((e) => !marks.has(`pago:${e.key}`))) {
          try {
            points += await claimReward(e.key, e.reason)
            await db.meta.put({ key: `pago:${e.key}`, value: '1' })
          } catch (error) {
            console.warn('recompensa não pedida, tenta de novo depois', error)
            break
          }
        }
      }
      if (!first && fresh.length) setCheer(rewardCheer(fresh, points))
      else if (first && points > 0) setCheer(firstRewardCheer(points))
    })().finally(() => {
      running.current = false
    })
  }, [signature]) // eslint-disable-line react-hooks/exhaustive-deps -- `signature` resume a lista e a loja

  // estável: a Celebration reinicia o tempo dela se o onDone mudar
  const clear = useCallback(() => setCheer(null), [])
  return { cheer, clear }
}
