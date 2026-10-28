import { Screen } from '../components/Screen'
import { signOut } from '../lib/sync'
import { Button } from '../components/Button'

export default function Profile() {
  return (
    <Screen title="Perfil">
      <Button variant="secondary" onClick={signOut} className="mt-6">
        Sair da conta
      </Button>
    </Screen>
  )
}
