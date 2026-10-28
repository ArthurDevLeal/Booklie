import { useLocation, useNavigate, useSearchParams } from 'react-router'

type OpenOptions = { params?: Record<string, string>; state?: unknown }

/**
 * Painel (sheet) aberto pelo endereço: `?painel=registrar&livro=…`. O voltar do iPhone fecha e o link abre direto.
 * `state` leva o que não cabe na URL (ex.: a mensagem de comemoração); some ao abrir pelo link, então é sempre opcional.
 */
export function usePanel() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const panel = params.get('painel')
  const own = location.state as { pushed?: boolean; data?: unknown } | null

  return {
    panel,
    param: (name: string) => params.get(name),
    data: own?.data,
    /** Abre o painel. Com outro já aberto, troca no lugar (menu → editar): o voltar leva para a tela, não para o menu. */
    open(name: string, { params: extra, state }: OpenOptions = {}) {
      const search = `?${new URLSearchParams({ painel: name, ...extra })}`
      navigate({ search }, { replace: !!panel, state: { pushed: panel ? own?.pushed : true, data: state } })
    },
    /** Fecha: volta no histórico se fomos nós que abrimos; aberto pelo link, só tira o painel do endereço. */
    close() {
      if (own?.pushed) navigate(-1)
      else navigate({ search: '' }, { replace: true })
    },
  }
}
