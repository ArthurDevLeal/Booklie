import { ChartColumn, House, Library, Plus, User, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { Link, NavLink } from 'react-router'

// mudou a ordem aqui, muda TABS no App.tsx (arrastar para o lado anda nela)
const tabs: [to: string, label: string, Icon: LucideIcon][] = [
  ['/', 'Hoje', House],
  ['/estante', 'Estante', Library],
  ['/estatisticas', 'Estatísticas', ChartColumn],
  ['/perfil', 'Perfil', User],
]

function Tab({ to, label, Icon }: { to: string; label: string; Icon: LucideIcon }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        `relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full ${isActive ? 'text-accent' : 'text-ink-2'}`
      }
    >
      {({ isActive }) => (
        <>
          {/* pílula da aba ativa: desliza de uma aba para a outra, como no iOS 26 */}
          {isActive && <motion.span layoutId="tab-pill" aria-hidden className="absolute inset-0 rounded-full bg-rose/70" transition={{ type: 'spring', bounce: 0.2, visualDuration: 0.35 }} />}
          <Icon size={22} strokeWidth={isActive ? 2.4 : 2} aria-hidden className="relative" />
          <span className={`relative text-[10px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>{label}</span>
        </>
      )}
    </NavLink>
  )
}

/** Tab bar do iOS 26: cápsula de vidro com as abas e, separado ao lado, o botão vinho de adicionar livro. */
export function TabBar() {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-4 bottom-[max(16px,calc(env(safe-area-inset-bottom)-8px))] z-10 flex items-center gap-3">
      <div className="glass flex h-[62px] min-w-0 flex-1 rounded-full p-1">
        {tabs.map(([to, label, Icon]) => <Tab key={to} to={to} label={label} Icon={Icon} />)}
      </div>
      <Link
        to="/adicionar"
        aria-label="Adicionar livro"
        className="press flex size-[62px] shrink-0 items-center justify-center rounded-full bg-wine text-on-wine shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_12px_28px_var(--shadow-wine)]"
      >
        <Plus size={28} strokeWidth={2.4} aria-hidden />
      </Link>
    </nav>
  )
}
