import type { Session } from '@supabase/supabase-js'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, MotionConfig, motion, useIsPresent, usePresenceData, useReducedMotion } from 'motion/react'
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate, NavigationType, UNSAFE_LocationContext, type Location } from 'react-router'
import type { Swiper as SwiperType } from 'swiper'
import { Swiper, SwiperSlide } from 'swiper/react'
import 'swiper/css'
import { Celebration } from './components/Celebration'
import { NoteAlert } from './components/NoteAlert'
import { PullToDismiss } from './components/PullToDismiss'
import { TabBar } from './components/TabBar'
import { db, type Profile as ProfileRow } from './lib/db'
import { storedSession, supabase } from './lib/supabase'
import { sync } from './lib/sync'
import { useRewardWatcher } from './lib/useAchievements'
import { useBack } from './lib/useBack'
import { PREF, usePref } from './lib/prefs'
import AddBook from './screens/AddBook'
import BookDetail from './screens/BookDetail'
import Collections, { CollectionDetail } from './screens/Collections'
import Extras from './screens/Extras'
import AllQuotes from './screens/Quotes'
import Achievements from './screens/Achievements'
import Review from './screens/Review'
import { ConfirmBook } from './screens/ConfirmBook'
import Journey from './screens/Journey'
import Onboarding from './screens/Onboarding'
import Profile from './screens/Profile'
import ReadingTimer from './screens/ReadingTimer'
import Shelf from './screens/Shelf'
import Shop from './screens/Shop'
import Stats from './screens/Stats'
import Today from './screens/Today'

// uma tela por aba, na ordem da TabBar
const TABS = [
  ['/', Today],
  ['/estante', Shelf],
  ['/estatisticas', Stats],
  ['/perfil', Profile],
] as const
const TAB_PATHS: string[] = TABS.map(([path]) => path)

/**
 * As abas ficam lado a lado num Swiper: o dedo arrasta a tela e ela acompanha. Cada aba rola sozinha
 * (guarda a própria rolagem), e o endereço continua mandando: tocar na TabBar desliza até a aba.
 */
function WithTabBar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const index = TAB_PATHS.indexOf(pathname)
  const [swiper, setSwiper] = useState<SwiperType>()
  const reduced = useReducedMotion()

  useEffect(() => {
    if (swiper && index >= 0 && swiper.activeIndex !== index) swiper.slideTo(index)
  }, [swiper, index])

  return (
    <>
      <Swiper
        className="h-full"
        initialSlide={Math.max(index, 0)}
        speed={reduced ? 0 : 350}
        // sem puxar além das pontas: o Hoje não arrasta para a esquerda nem o Perfil para a direita
        resistanceRatio={0}
        // carrossel que rola de lado dentro da aba fica com o arrasto
        noSwipingSelector=".overflow-x-auto"
        onSwiper={setSwiper}
        // lê o endereço na hora: o toque na TabBar já navegou e não pode empilhar de novo
        onSlideChange={(s) => TAB_PATHS[s.activeIndex] !== window.location.pathname && navigate(TAB_PATHS[s.activeIndex])}
      >
        {TABS.map(([path, Tab]) => (
          <SwiperSlide key={path}>
            {({ isActive }) => (
              // espaço para a tab bar flutuante não cobrir o fim da tela; inert: foco e leitor de tela só na aba à vista
              // overflow-x-hidden: brilho decorativo mais largo que a tela (o do Perfil) não vira rolagem para o lado
              <div inert={!isActive} className="h-full overflow-x-hidden overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom)+108px)]">
                <Tab />
              </div>
            )}
          </SwiperSlide>
        ))}
      </Swiper>
      <TabBar />
    </>
  )
}

/** Fim do onboarding (ou já logada em /bem-vinda): vai para onde ela escolheu no último passo. */
function AfterOnboarding() {
  const next = useLocation().state?.next
  return <Navigate to={next === '/adicionar' ? next : '/'} replace />
}

// tela aberta por toque sobe de baixo, por cima; ao voltar, desce. A de trás fica parada: encolher ela
// obrigava o iPhone a refazer a cada quadro os desfoques e o vidro dela (a subida engasgava)
const push = {
  enter: (dir: number) => (dir > 0 ? { y: '100%', zIndex: 1 } : { y: 0, zIndex: 1 }),
  center: { y: 0, zIndex: 1 },
  exit: (dir: number) => (dir > 0 ? { y: 0, zIndex: 0 } : { y: '100%', zIndex: 2 }),
}

/**
 * Camada de uma tela na pilha. Enquanto ela se move (a que sobe, ou a que desce ao voltar), marca `data-moving`:
 * o vidro de dentro perde o desfoque nesses 400 ms (tokens.css). Refazer o blur a cada quadro de uma camada andando
 * era o que mais engasgava o iPhone. A de trás fica parada e mantém o vidro.
 */
function ScreenLayer({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const present = useIsPresent()
  const dir = usePresenceData() as number
  const moves = present ? dir > 0 : dir < 0
  return (
    <motion.div
      ref={ref}
      data-screen
      custom={dir}
      variants={push}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{ type: 'spring', bounce: 0, visualDuration: 0.4 }}
      onAnimationStart={() => moves && ref.current?.setAttribute('data-moving', '')}
      onAnimationComplete={(variant) => {
        ref.current?.removeAttribute('data-moving')
        // focar durante a subida chama o teclado e a rolagem do iPhone no meio dela: espera terminar
        if (variant === 'center') document.querySelector<HTMLElement>('[data-screen] [data-autofocus]')?.focus({ preventScroll: true })
      }}
      className="fixed inset-0 will-change-transform overflow-x-hidden overflow-y-auto overscroll-contain bg-bg shadow-[0_0_24px_var(--shadow-tint)]"
    >
      {children}
    </motion.div>
  )
}

/**
 * As abas com o endereço congelado: dentro delas, useLocation devolve o último endereço de aba.
 * Pelo contexto direto, não por <Routes location>: o Routes escuta o endereço de verdade e entregava um objeto novo
 * a cada navegação, re-renderizando as 4 abas (as Estatísticas recalculavam o ano inteiro a cada volta).
 * memo: o inert de fora muda sem re-renderizar nada aqui dentro.
 */
const TabLayer = memo(function TabLayer({ location }: { location: Location }) {
  const value = useMemo(() => ({ location, navigationType: NavigationType.Pop }), [location])
  return (
    <UNSAFE_LocationContext.Provider value={value}>
      <WithTabBar />
    </UNSAFE_LocationContext.Provider>
  )
})

type StackProps = { session: Session | null; onboarding: boolean; profile: ProfileRow | null | undefined }

/**
 * Cada tela rola dentro da própria camada fixa (não na janela): assim duas telas convivem durante a animação,
 * cada uma guarda a sua rolagem e o que é `fixed` dentro dela (rodapé do Confirmar) anda junto.
 * As abas de baixo são uma tela só aqui; entre elas quem anima é o WithTabBar.
 */
function Stack({ session, onboarding, profile }: StackProps) {
  const location = useLocation()
  const screen = TAB_PATHS.includes(location.pathname) ? 'abas' : location.pathname
  // idx do histórico do React Router: menor que o anterior = voltou
  const idx: number = window.history.state?.idx ?? 0
  const back = useBack()
  const [nav, setNav] = useState({ screen, idx, dir: 1 })
  // voltar para as abas sempre desce a tela de cima (mesmo num replace, que não muda o idx)
  if (nav.screen !== screen) setNav({ screen, idx, dir: screen === 'abas' || idx < nav.idx ? -1 : 1 })
  else if (nav.idx !== idx) setNav({ ...nav, idx })

  const routes = (
    <Routes location={location}>
      <Route path="/bem-vinda" element={session && !onboarding ? <AfterOnboarding /> : <Onboarding session={session} profile={profile} />} />
      <Route element={session && !onboarding ? <Outlet /> : <Navigate to="/bem-vinda" replace />}>
        <Route element={<WithTabBar />}>
          {/* a tela de cada aba vem do Swiper do WithTabBar; aqui só os endereços */}
          {TAB_PATHS.map((path) => <Route key={path} path={path} />)}
        </Route>
        <Route path="adicionar" element={<AddBook />} />
        <Route path="adicionar/confirmar" element={<ConfirmBook />} />
        <Route path="livro/:bookId" element={<BookDetail />} />
        <Route path="jornada" element={<Journey />} />
        <Route path="colecoes" element={<Collections />} />
        <Route path="citacoes" element={<AllQuotes />} />
        <Route path="conquistas" element={<Achievements />} />
        <Route path="retrospectiva/:year?" element={<Review />} />
        <Route path="colecao/:collectionId" element={<CollectionDetail />} />
        <Route path="loja" element={<Shop />} />
        <Route path="extras" element={<Extras />} />
        <Route path="leitura/:bookId?" element={<ReadingTimer />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )

  const signedIn = !!session && !onboarding
  const covered = screen !== 'abas'
  // endereço que as abas enxergam: o último delas. Coberta, a aba não re-renderiza a cada tela aberta por cima
  // voltar para a mesma aba devolve a mesma entrada do histórico (mesma key): nada muda, nada re-renderiza
  const [tabLocation, setTabLocation] = useState(location)
  if (!covered && location.key !== tabLocation.key) setTabLocation(location)

  return (
    <>
      {/* as abas ficam sempre montadas por baixo, paradas: voltar só desce a tela de cima. Desmontar e montar
          as 4 abas (carrossel, calendário, estante) a cada volta travava o começo da descida no iPhone.
          De quebra, cada aba guarda a rolagem. Coberta, fica inert (sem foco nem leitor de tela). */}
      {signedIn && (
        <div data-screen inert={covered} aria-hidden={covered || undefined} className="fixed inset-0 isolate overflow-hidden bg-bg">
          <TabLayer location={tabLocation} />
        </div>
      )}
      <AnimatePresence initial={false} custom={nav.dir}>
        {!(signedIn && screen === 'abas') && (
          <ScreenLayer key={screen}>
            {/* telas que sobem de baixo descem puxando no topo; as boas-vindas não */}
            {screen === 'abas' || screen === '/bem-vinda' ? routes : <PullToDismiss enabled onDismiss={back}>{routes}</PullToDismiss>}
          </ScreenLayer>
        )}
      </AnimatePresence>
    </>
  )
}

/** Selo ganho ou desafio fechado: confete por cima de qualquer tela, e os biscoitinhos pedidos ao servidor. */
function RewardCheer() {
  const { cheer, clear } = useRewardWatcher()
  return cheer ? <Celebration message={cheer} onDone={clear} /> : null
}

export default function App() {
  // undefined = ainda lendo a sessão; evita piscar a tela de entrar. A salva no aparelho abre o app sem esperar a rede
  const [session, setSession] = useState<Session | null | undefined>(() => storedSession() ?? undefined)

  useEffect(() => {
    // sem rede, a renovação falha e volta null: fica a salva. Sair de verdade chega como SIGNED_OUT
    supabase.auth
      .getSession()
      .then(({ data }) => setSession((cur) => data.session ?? cur ?? null))
      .catch(() => setSession((cur) => cur ?? null)) // armazenamento com problema: mostra o login em vez de tela branca
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (s || event === 'SIGNED_OUT') setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) void sync() // ao abrir o app e logo depois do login
  }, [session])

  // null = ainda não chegou do servidor (logo depois do login, ou offline): não segura o app por isso
  const profile = useLiveQuery(async () => (session ? ((await db.profiles.toCollection().first()) ?? null) : null), [session])
  const onboarding = profile?.onboarded === false // conta nova: passos do nome e do primeiro livro

  // "Menos animação" do Perfil vale mesmo com o iPhone sem o ajuste de reduzir movimento
  const [motionPref] = usePref<'user' | 'always'>(PREF.motion, 'user')

  if (session === undefined || (session && profile === undefined)) return null

  return (
    // quem pediu menos movimento no iPhone: some o deslizar, fica só o esmaecer
    <MotionConfig reducedMotion={motionPref}>
      <BrowserRouter>
        <Stack session={session} onboarding={onboarding} profile={profile} />
        {session && !onboarding && <RewardCheer />}
        {session && !onboarding && <NoteAlert userId={session.user.id} />}
      </BrowserRouter>
    </MotionConfig>
  )
}
