import { ChartColumn, House, Library, Plus, User, type LucideIcon } from 'lucide-react'
import { Link, NavLink } from 'react-router'

// mudou a ordem aqui, muda TAB_PATHS no App.tsx (arrastar para o lado anda nela)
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
        `flex h-full flex-col items-center justify-center gap-[3px] text-[11px] ${isActive ? 'font-bold text-accent' : 'font-medium text-ink-2'}`
      }
    >
      <Icon size={24} aria-hidden />
      {label}
    </NavLink>
  )
}

export function TabBar() {
  return (
    <nav
      aria-label="Navegação principal"
      className="glass fixed inset-x-4 bottom-[max(16px,calc(env(safe-area-inset-bottom)-8px))] z-10 grid h-[68px] grid-cols-5 items-center rounded-full"
    >
      {tabs.slice(0, 2).map(([to, label, Icon]) => <Tab key={to} to={to} label={label} Icon={Icon} />)}
      <Link
        to="/adicionar"
        aria-label="Adicionar livro"
        className="flex size-[52px] items-center justify-center justify-self-center rounded-full bg-rose text-rose-ink shadow-[0_8px_20px_color-mix(in_srgb,var(--rose-ink)_25%,transparent)]"
      >
        <Plus size={26} strokeWidth={2.4} aria-hidden />
      </Link>
      {tabs.slice(2).map(([to, label, Icon]) => <Tab key={to} to={to} label={label} Icon={Icon} />)}
    </nav>
  )
}
