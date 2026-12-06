import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import { Sidebar } from './components/layout/Sidebar'
import { MobileTabBar, MobileTopBar } from './components/layout/MobileNav'
import { CommandPalette } from './components/common/CommandPalette'
import { Toasts } from './components/common/Toasts'
import { TaskModalHost } from './components/kanban/TaskModal'
import { useApplySpellcheck, useApplyTheme } from './lib/theme'
import { TodayView } from './views/TodayView'
import { BoardView } from './views/BoardView'
import { CalendarView } from './views/CalendarView'
import { HabitsView } from './views/HabitsView'
import { SettingsView } from './views/SettingsView'
import { cloudEnabled } from './lib/cloud/config'
import { useCloud } from './store/cloud'
import { LoginScreen } from './components/cloud/LoginScreen'
import { ImportPrompt, WorkspaceStatus } from './components/cloud/Workspace'

// The editor and charts are the heaviest dependencies; load them only when those screens open.
const PageView = lazy(() => import('./views/PageView').then((m) => ({ default: m.PageView })))
const DashboardView = lazy(() => import('./views/DashboardView').then((m) => ({ default: m.DashboardView })))
const StarsView = lazy(() => import('./views/StarsView').then((m) => ({ default: m.StarsView })))
const MessagesView = lazy(() => import('./views/MessagesView').then((m) => ({ default: m.MessagesView })))
const ImagesView = lazy(() => import('./views/ImagesView').then((m) => ({ default: m.ImagesView })))
const SkyPreview = import.meta.env.DEV ? lazy(() => import('./views/SkyPreview').then((m) => ({ default: m.SkyPreview }))) : null

function Layout() {
  useApplyTheme()
  useApplySpellcheck()
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <MobileTopBar />
        <main className="px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-6 md:px-10 md:py-12">
          <Suspense fallback={<p className="text-muted">Yükleniyor…</p>}>
            {cloudEnabled ? (
              <WorkspaceStatus>
                <Outlet />
              </WorkspaceStatus>
            ) : (
              <Outlet />
            )}
          </Suspense>
        </main>
      </div>
      <MobileTabBar />
      <TaskModalHost />
      <CommandPalette />
      <Toasts />
      {cloudEnabled && <ImportPrompt />}
    </div>
  )
}

/** In cloud mode nothing but the sign-in screen is shown until one of the two people signs in. */
function CloudGate() {
  useApplyTheme()
  const person = useCloud((s) => s.person)
  if (person === undefined) return <div className="min-h-screen bg-bg" />
  if (person === null) return <LoginScreen />
  return <Layout />
}

const SESSION = 'akis-session'

/** Opening the app starts on Today; a refresh within the same session keeps the current screen. */
function StartOnToday() {
  const navigate = useNavigate()
  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION)) return
      sessionStorage.setItem(SESSION, '1')
      // A message notification opens the chat; that is where the person meant to go.
      if (location.pathname === '/mesajlar') return
    } catch {
      return
    }
    navigate('/', { replace: true })
  }, [navigate])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <StartOnToday />
      <Routes>
        <Route element={cloudEnabled ? <CloudGate /> : <Layout />}>
          <Route index element={<TodayView />} />
          <Route path="pano" element={<BoardView />} />
          <Route path="takvim" element={<CalendarView />} />
          <Route path="aliskanliklar" element={<HabitsView />} />
          <Route path="ilerleme" element={<DashboardView />} />
          <Route path="ayarlar" element={<SettingsView />} />
          {cloudEnabled && <Route path="yildizlar" element={<StarsView />} />}
          {cloudEnabled && <Route path="mesajlar" element={<MessagesView />} />}
          <Route path="bahce" element={<Navigate to="/yildizlar" replace />} />
          <Route path="gorseller" element={<ImagesView />} />
          {SkyPreview && <Route path="onizleme/yildizlar" element={<SkyPreview />} />}
          <Route path="sayfa/:id" element={<PageView />} />
          <Route path="*" element={<TodayView />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
