import type { Session } from '@supabase/supabase-js'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { TabBar } from './components/TabBar'
import { db } from './lib/db'
import { supabase } from './lib/supabase'
import { sync } from './lib/sync'
import AddBook from './screens/AddBook'
import BookDetail from './screens/BookDetail'
import { ConfirmBook } from './screens/ConfirmBook'
import Journey from './screens/Journey'
import Onboarding from './screens/Onboarding'
import Profile from './screens/Profile'
import Shelf from './screens/Shelf'
import Stats from './screens/Stats'
import Today from './screens/Today'

function WithTabBar() {
  return (
    // espaço para a tab bar flutuante não cobrir o fim da tela
    <div className="pb-[calc(env(safe-area-inset-bottom)+108px)]">
      <Outlet />
      <TabBar />
    </div>
  )
}

/** Fim do onboarding (ou já logada em /bem-vinda): vai para onde ela escolheu no último passo. */
function AfterOnboarding() {
  const next = useLocation().state?.next
  return <Navigate to={next === '/adicionar' ? next : '/'} replace />
}

export default function App() {
  // undefined = ainda lendo a sessão salva; evita piscar a tela de entrar
  const [session, setSession] = useState<Session | null>()

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null)) // armazenamento com problema: mostra o login em vez de tela branca
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) void sync() // ao abrir o app e logo depois do login
  }, [session])

  // null = ainda não chegou do servidor (logo depois do login, ou offline): não segura o app por isso
  const profile = useLiveQuery(async () => (session ? ((await db.profiles.toCollection().first()) ?? null) : null), [session])
  const onboarding = profile?.onboarded === false // conta nova: passos do nome e do primeiro livro

  if (session === undefined || (session && profile === undefined)) return null

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/bem-vinda" element={session && !onboarding ? <AfterOnboarding /> : <Onboarding session={session} profile={profile} />} />
        <Route element={session && !onboarding ? <Outlet /> : <Navigate to="/bem-vinda" replace />}>
          <Route element={<WithTabBar />}>
            <Route index element={<Today />} />
            <Route path="estante" element={<Shelf />} />
            <Route path="estatisticas" element={<Stats />} />
            <Route path="perfil" element={<Profile />} />
          </Route>
          <Route path="adicionar" element={<AddBook />} />
          <Route path="adicionar/confirmar" element={<ConfirmBook />} />
          <Route path="livro/:bookId" element={<BookDetail />} />
          <Route path="jornada" element={<Journey />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
