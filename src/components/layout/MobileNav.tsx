import { NavLink, useNavigate } from 'react-router-dom'
import { CalendarDays, Menu as MenuIcon, MessageCircle, Search, Sparkles, SquareKanban, Sprout, Sun } from 'lucide-react'
import { cloudEnabled, WORKSPACES } from '../../lib/cloud/config'
import { switchWorkspace } from '../../lib/cloud/auth'
import { useUnread } from '../../lib/useUnread'
import { useCloud } from '../../store/cloud'
import { useUI } from '../../store/ui'

// What a phone reaches in one tap; everything else is in the menu.
const TABS = cloudEnabled
  ? [
      { to: '/', label: 'Bugün', icon: Sun },
      { to: '/pano', label: 'Pano', icon: SquareKanban },
      { to: '/mesajlar', label: 'Mesajlar', icon: MessageCircle },
      { to: '/yildizlar', label: 'Yıldızlar', icon: Sparkles },
    ]
  : [
      { to: '/', label: 'Bugün', icon: Sun },
      { to: '/pano', label: 'Pano', icon: SquareKanban },
      { to: '/takvim', label: 'Takvim', icon: CalendarDays },
      { to: '/aliskanliklar', label: 'Alışkanlık', icon: Sprout },
    ]

const tabClass = 'relative flex flex-1 flex-col items-center gap-0.5 pb-1 pt-2 text-[11px] font-medium'

/** The phone's top bar: the name, whose workspace is open, and search. */
export function MobileTopBar() {
  const setPalette = useUI((s) => s.setPalette)
  const current = useCloud((s) => s.workspace)
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-bg/95 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden">
      <span className="font-display text-xl font-semibold tracking-tight">
        Akış<span className="ml-0.5 inline-block size-1.5 rounded-full bg-accent align-baseline" aria-hidden />
      </span>
      {cloudEnabled && (
        <div role="tablist" aria-label="Alan" className="ml-auto flex rounded-full border border-line p-0.5 text-[13px]">
          {WORKSPACES.map((w) => (
            <button
              key={w.id}
              role="tab"
              aria-selected={current === w.id}
              onClick={() => {
                if (current === w.id) return
                switchWorkspace(w.id)
                navigate('/')
              }}
              className={`rounded-full px-3 py-1 ${current === w.id ? 'bg-ink font-medium text-bg' : 'text-muted'}`}
            >
              {w.name}
            </button>
          ))}
        </div>
      )}
      <button
        onClick={() => setPalette(true)}
        className={`grid size-9 place-items-center rounded-full text-muted hover:bg-sunken ${cloudEnabled ? '' : 'ml-auto'}`}
        aria-label="Ara ya da ekle"
      >
        <Search className="size-5" />
      </button>
    </header>
  )
}

/** Tabs along the bottom of a phone, within thumb reach. */
export function MobileTabBar() {
  const setDrawer = useUI((s) => s.setDrawer)
  const person = useCloud((s) => s.person)
  const unread = useUnread(person)
  return (
    <nav
      aria-label="Sekmeler"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {TABS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) => `${tabClass} ${isActive ? 'text-accent' : 'text-muted'}`}
        >
          {({ isActive }) => (
            <>
              <span className={`absolute inset-x-6 top-0 h-0.5 rounded-full ${isActive ? 'bg-accent' : ''}`} aria-hidden />
              <span className="relative">
                <Icon className="size-[22px]" strokeWidth={isActive ? 2.2 : 1.8} />
                {to === '/mesajlar' && unread > 0 && (
                  <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">
                    {unread}
                  </span>
                )}
              </span>
              {label}
              {to === '/mesajlar' && unread > 0 && <span className="sr-only">, {unread} okunmamış</span>}
            </>
          )}
        </NavLink>
      ))}
      <button onClick={() => setDrawer(true)} className={`${tabClass} text-muted`}>
        <MenuIcon className="size-[22px]" strokeWidth={1.8} />
        Menü
      </button>
    </nav>
  )
}
