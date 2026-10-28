import { Screen } from '../components/Screen'
import { signOut } from '../lib/sync'

export default function Profile() {
  return (
    <Screen title="Perfil">
      <button
        type="button"
        onClick={signOut}
        className="mt-6 h-14 w-full rounded-full bg-surface-2 text-lg font-semibold text-ink"
      >
        Sair da conta
      </button>
    </Screen>
  )
}
