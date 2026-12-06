// Installing Akış as an app on a phone: service worker registration and the install prompt.
import { useSyncExternalStore } from 'react'

interface InstallPrompt extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallPrompt | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function registerServiceWorker() {
  // Production only: in development a cached app would hide code changes.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.error('Akış: service worker kaydedilemedi', err))
  })
  watchForUpdates()
  // Chrome on Android offers its own install button; keep the event so ours can trigger it.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallPrompt
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    emit()
  })
}

// A phone keeps an installed app alive for days, so it would go on running an old build long after a
// deploy. Whenever Akış comes back to the screen (and every half hour in the background) it asks for the
// current index.html; if that names a different main script, there is a new version and the page reloads.
const mainScript = (html: string) => html.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1] ?? null
let lastCheck = 0

async function checkForUpdate() {
  if (Date.now() - lastCheck < 60_000) return
  lastCheck = Date.now()
  const running = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')?.getAttribute('src')
  if (!running) return
  try {
    const res = await fetch('/', { cache: 'no-store' })
    const latest = res.ok ? mainScript(await res.text()) : null
    if (latest && latest !== running) {
      void navigator.serviceWorker.getRegistration().then((reg) => reg?.update())
      window.location.reload()
    }
  } catch {
    // Offline: try again next time.
  }
}

function watchForUpdates() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForUpdate()
  })
  setInterval(() => {
    if (document.visibilityState === 'hidden') void checkForUpdate()
  }, 30 * 60_000)
  setTimeout(() => void checkForUpdate(), 10_000)
}

/** Opened from the home screen icon rather than a browser tab. */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export const isMobile = () => isIOS() || /android/i.test(navigator.userAgent)

/** Whether the browser's own install dialog can be opened from a button. */
export function useCanPromptInstall() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => deferred !== null,
  )
}

export async function promptInstall() {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  emit()
  return outcome === 'accepted'
}
