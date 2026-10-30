// Aparência deste aparelho: segue o iPhone (auto) ou fica fixa em claro/escuro. O index.html aplica antes do primeiro
// quadro (sem piscar); aqui aplica de novo quando ela troca no Perfil ou quando o iPhone troca sozinho.
import { useSyncExternalStore } from 'react'
import { PREF, store, stored } from './prefs'

export type Theme = 'auto' | 'light' | 'dark'

const system = matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

export const resolveTheme = (theme: Theme, systemDark: boolean): 'light' | 'dark' => (theme === 'auto' ? (systemDark ? 'dark' : 'light') : theme)

function apply() {
  const resolved = resolveTheme(stored<Theme>(PREF.theme, 'auto'), system.matches)
  const root = document.documentElement
  root.dataset.theme = resolved
  // barra de status (quando aparece) na cor do chão do tema
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim())
  for (const fn of listeners) fn()
}

export function setTheme(theme: Theme) {
  store(PREF.theme, theme)
  apply()
}

/** Liga a troca automática (iPhone mudou de claro para escuro com o app aberto). Chamar uma vez no main. */
export function watchTheme() {
  system.addEventListener('change', apply)
  apply()
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Tema em uso agora ('light' | 'dark'), para quem precisa da cor pronta (o shader do Hoje). */
export const useResolvedTheme = () => useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme ?? 'light')
