import { useEffect, useSyncExternalStore } from 'react'
import { useSettings, type Theme } from '../store/settings'

export type Palette = Exclude<Theme, 'system'>

export const THEMES: { id: Palette; name: string; note: string; dark: boolean; swatch: [string, string, string] }[] = [
  { id: 'fildisi', name: 'Fildişi', note: 'Sıcak kâğıt, bordo vurgu', dark: false, swatch: ['#F7F4EE', '#1C1A17', '#7A2E3A'] },
  { id: 'kagit', name: 'Kâğıt', note: 'Serin beyaz, lacivert vurgu', dark: false, swatch: ['#F6F7F9', '#161A22', '#2F4A8A'] },
  { id: 'adacayi', name: 'Adaçayı', note: 'Yumuşak yeşil, orman vurgu', dark: false, swatch: ['#F1F3EE', '#1B2219', '#3E6A49'] },
  { id: 'gece', name: 'Gece', note: 'Kömür grisi, altın vurgu', dark: true, swatch: ['#131313', '#EDE8DF', '#C9A96E'] },
  { id: 'murekkep', name: 'Mürekkep', note: 'Gece mavisi, gül vurgu', dark: true, swatch: ['#10141F', '#E6E9F0', '#DC93A3'] },
]

const query = '(prefers-color-scheme: dark)'
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(query)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

export function usePalette(): Palette {
  const theme = useSettings((s) => s.theme)
  const systemDark = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
  if (theme === 'system') return systemDark ? 'gece' : 'fildisi'
  return THEMES.some((t) => t.id === theme) ? theme : 'fildisi'
}

export function useResolvedTheme(): 'light' | 'dark' {
  const palette = usePalette()
  return THEMES.find((t) => t.id === palette)?.dark ? 'dark' : 'light'
}

export function useApplyTheme() {
  const palette = usePalette()
  const resolved = useResolvedTheme()
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.dataset.palette = palette
    // The phone's status bar takes the page's colour.
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim()
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
  }, [palette, resolved])
}

/** `spellcheck` is inherited, so setting it on <html> covers the editor, inputs and textareas alike. */
export function useApplySpellcheck() {
  const on = useSettings((s) => s.spellcheck)
  useEffect(() => {
    document.documentElement.spellcheck = on
  }, [on])
}
