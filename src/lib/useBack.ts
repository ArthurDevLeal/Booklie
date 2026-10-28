import { useNavigate } from 'react-router'

/** Volta uma tela; aberto direto pela URL não tem para onde voltar, então cai na tela Hoje. */
export function useBack() {
  const navigate = useNavigate()
  return () => ((history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/'))
}
