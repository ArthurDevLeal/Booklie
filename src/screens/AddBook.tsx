import { Screen, Soon } from '../components/Screen'

export default function AddBook() {
  return (
    <Screen title="Adicionar livro" back>
      <Soon />
    </Screen>
  )
}

export function ConfirmBook() {
  return (
    <Screen title="Confirmar livro" back>
      <Soon />
    </Screen>
  )
}
