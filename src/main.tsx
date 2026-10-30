// peso e tamanho óptico variáveis: o número grande ganha o corte de título sozinho
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import './styles/tokens.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { startAutoSync } from './lib/sync'

startAutoSync()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
