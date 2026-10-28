import type { Session } from '@supabase/supabase-js'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useOutlet } from 'react-router'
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

// abas da TabBar, da esquerda para a direita
const TAB_PATHS = ['/', '/estante', '/estatisticas', '/perfil']

// a tela que chega vem do lado da aba (direita = aba seguinte) e a que sai vai para o outro
const slide = {
  enter: (dir: number) => ({ x: dir * 48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir * -48, opacity: 0 }),
}

/** O toque começou num carrossel que rola de lado (ou num painel aberto)? Aí o arrasto é dele, não troca de aba. */
function ownsHorizontalSwipe(target: EventTarget) {
  for (let el = target as HTMLElement | null; el; el = el.parentElement) {
    if (el.tagName === 'DIALOG') return true
    const overflow = getComputedStyle(el).overflowX
    if ((overflow === 'auto' || overflow === 'scroll') && el.scrollWidth > el.clientWidth) return true
  }
  return false
}

function WithTabBar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const outlet = useOutlet()
  const index = TAB_PATHS.indexOf(pathname)
  const [nav, setNav] = useState({ index, dir: 0 })
  if (nav.index !== index) setNav({ index, dir: Math.sign(index - nav.index) })
  const start = useRef<{ x: number; y: number } | null>(null)

  function onTouchEnd(e: TouchEvent) {
    const from = start.current
    start.current = null
    if (!from || index < 0) return
    const dx = e.changedTouches[0].clientX - from.x
    const dy = e.changedTouches[0].clientY - from.y
    // gesto de lado de verdade: andou 60 px e bem mais na horizontal que na vertical
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2) return
    const next = TAB_PATHS[index + (dx < 0 ? 1 : -1)]
    if (next) navigate(next)
  }

  return (
    // espaço para a tab bar flutuante não cobrir o fim da tela
    <div
      className="relative overflow-x-clip pb-[calc(env(safe-area-inset-bottom)+108px)]"
      // eventos de toque, não pointer: continuam chegando enquanto o iPhone rola a página
      onTouchStart={(e) => {
        const t = e.touches[0]
        start.current = e.touches.length === 1 && !ownsHorizontalSwipe(e.target) ? { x: t.clientX, y: t.clientY } : null
      }}
      onTouchEnd={onTouchEnd}
    >
      <AnimatePresence mode="popLayout" initial={false} custom={nav.dir}>
        <motion.div key={pathname} custom={nav.dir} variants={slide} initial="enter" animate="center" exit="exit" transition={{ type: 'spring', bounce: 0, visualDuration: 0.3 }}>
          {outlet}
        </motion.div>
      </AnimatePresence>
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
    // quem pediu menos movimento no iPhone: some o deslizar, fica só o esmaecer
    <MotionConfig reducedMotion="user">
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
    </MotionConfig>
  )
}
