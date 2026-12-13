import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { storage } from '../lib/storage'

/** A colour theme, or 'system' to follow the device: Fildişi by day, Gece by night. */
export type Theme = 'fildisi' | 'kagit' | 'adacayi' | 'gece' | 'murekkep' | 'system'

interface SettingsState {
  name: string
  theme: Theme
  seeded: boolean
  /** Browser spell checking in every text field. Off by default: browsers often check Turkish against an English dictionary. */
  spellcheck: boolean
  /** Look of the tavla table on this device, and whether the table makes sounds. */
  tavlaTheme: string
  tavlaSound: boolean
  setTavlaTheme: (id: string) => void
  setTavlaSound: (on: boolean) => void
  setName: (name: string) => void
  setTheme: (theme: Theme) => void
  setSpellcheck: (on: boolean) => void
  markSeeded: () => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      name: '',
      theme: 'fildisi',
      seeded: false,
      spellcheck: false,
      tavlaTheme: 'ceviz',
      tavlaSound: true,
      setTavlaTheme: (tavlaTheme) => set({ tavlaTheme }),
      setTavlaSound: (tavlaSound) => set({ tavlaSound }),
      setName: (name) => set({ name }),
      setTheme: (theme) => set({ theme }),
      setSpellcheck: (spellcheck) => set({ spellcheck }),
      markSeeded: () => set({ seeded: true }),
    }),
    {
      name: 'akis-settings',
      storage,
      version: 1,
      // Version 0 only knew light, dark and system.
      migrate: (persisted, version) => {
        const s = persisted as Omit<Partial<SettingsState>, 'theme'> & { theme?: string }
        if (version < 1) s.theme = s.theme === 'dark' ? 'gece' : s.theme === 'system' ? 'system' : 'fildisi'
        return s as SettingsState
      },
    },
  ),
)
