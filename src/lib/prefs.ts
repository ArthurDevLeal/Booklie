// Preferências deste aparelho (localStorage, em JSON): conveniência, não dado da conta.
// Sem armazenamento (aba privada) tudo funciona com o padrão; só não lembra.
import { useSyncExternalStore } from 'react'

export function stored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

const listeners = new Set<() => void>()

export function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // sem armazenamento: só não lembra na próxima vez
  }
  for (const fn of listeners) fn()
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Preferência que a tela lê e muda; quem mais usa a mesma chave atualiza junto. */
export function usePref<T extends string | number | boolean>(key: string, fallback: T) {
  const value = useSyncExternalStore(subscribe, () => stored(key, fallback))
  return [value, (next: T) => store(key, next)] as const
}

// chaves usadas em mais de um lugar
export const PREF = {
  logMode: 'registrar:modo', // 'at' | 'read'
  motion: 'movimento', // 'user' (segue o iPhone) | 'always' (menos animação)
  confetti: 'confete',
  chime: 'sininho',
  timerMinutes: 'leitura:minutos',
  timerSound: 'leitura:som',
  hideBalance: 'loja:ocultar', // saldo da lojinha escondido (olho), como nos apps de banco
  theme: 'tema', // 'light' (padrão) | 'dark' | 'auto' (segue o iPhone); o index.html lê esta chave antes do React
} as const
