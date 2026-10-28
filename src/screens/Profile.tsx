import { Screen } from '../components/Screen'
import { supabase } from '../lib/supabase'

export default function Profile() {
  return (
    <Screen title="Perfil">
      {/* shortcut: sem Dexie ainda, então sair não precisa limpar nada (ARCHITECTURE §4) */}
      <button
        type="button"
        onClick={() => supabase.auth.signOut()}
        className="mt-6 h-14 w-full rounded-full bg-surface-2 text-lg font-semibold text-ink"
      >
        Sair da conta
      </button>
    </Screen>
  )
}
