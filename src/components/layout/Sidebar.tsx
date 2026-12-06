import { NavLink } from 'react-router-dom'
import { CalendarDays, Gamepad2, Images, Search, Settings, Sparkles, SquareKanban, Sprout, Sun, TrendingUp, X } from 'lucide-react'
import { useUI } from '../../store/ui'
import { PageTree } from './PageTree'
import { cloudEnabled } from '../../lib/cloud/config'
import { AccountFooter, WorkspaceSwitcher } from '../cloud/Workspace'
import { NudgeButton } from '../cloud/Nudge'

export const NAV: { to: string; label: string; icon: typeof Sun; phoneOnly?: boolean }[] = [
  { to: '/', label: 'Bugün', icon: Sun },
  { to: '/pano', label: 'Pano', icon: SquareKanban },
  { to: '/takvim', label: 'Takvim', icon: CalendarDays },
  { to: '/aliskanliklar', label: 'Alışkanlıklar', icon: Sprout },
  { to: '/ilerleme', label: 'İlerleme', icon: TrendingUp },
  // The shared streak needs both people's history, so it exists only with the database.
  ...(cloudEnabled ? [{ to: '/yildizlar', label: 'Yıldızlar', icon: Sparkles }] : []),
  { to: '/oyunlar', label: 'Oyunlar', icon: Gamepad2 },
  // Removed from the computer by the user's wish; still in the phone's menu.
  { to: '/gorseller', label: 'Görseller', icon: Images, phoneOnly: true },
]

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 border-l-2 py-1.5 pl-2.5 pr-2 text-[14.5px] ${
    isActive ? 'border-accent font-medium text-ink' : 'border-transparent text-muted hover:bg-sunken hover:text-ink'
  }`

function Logo() {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-display text-[1.7rem] font-semibold leading-none tracking-tight">Akış</span>
      <span className="size-1.5 rounded-full bg-accent" aria-hidden />
    </div>
  )
}

export function Sidebar() {
  const setPalette = useUI((s) => s.setPalette)
  const drawerOpen = useUI((s) => s.drawerOpen)
  const setDrawer = useUI((s) => s.setDrawer)
  const close = () => setDrawer(false)

  return (
    <>
      {drawerOpen && <div className="fixed inset-0 z-30 bg-ink/25 md:hidden" onClick={close} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-line bg-bg transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          drawerOpen ? 'translate-x-0 shadow-card' : '-translate-x-full'
        }`}
        aria-label="Ana menü"
      >
        <div className="flex items-center justify-between px-4 pb-3 pt-4">
          <Logo />
          <button onClick={close} className="rounded-md p-1 text-muted hover:bg-sunken md:hidden" aria-label="Menüyü kapat">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-3">
          {/* On a phone the top bar switches workspaces. */}
          {cloudEnabled && (
            <div className="max-md:hidden">
              <WorkspaceSwitcher onSwitch={close} />
            </div>
          )}
          <button
            onClick={() => {
              close()
              setPalette(true)
            }}
            className="mb-4 flex w-full items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm text-muted hover:border-faint"
          >
            <Search className="size-4" />
            Ara ya da ekle
            <kbd className="ml-auto rounded border max-md:hidden border-line px-1.5 text-[11px] text-faint">Ctrl K</kbd>
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-0.5">
            {NAV.map(({ to, label, icon: Icon, phoneOnly }) => (
              <li key={to} className={phoneOnly ? 'md:hidden' : undefined}>
                <NavLink to={to} end={to === '/'} className={navClass} onClick={close}>
                  <Icon className="size-[18px]" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
          <PageTree />
        </nav>
        <div className="border-t border-line px-3 py-2">
          {cloudEnabled && <NudgeButton onDone={close} />}
          <NavLink to="/ayarlar" className={navClass} onClick={close}>
            <Settings className="size-[18px]" />
            Ayarlar
          </NavLink>
          {cloudEnabled && <AccountFooter />}
        </div>
      </aside>
    </>
  )
}
