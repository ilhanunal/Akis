import { useMemo } from 'react'
import { create } from 'zustand'
import type { ActivityEvent, Answer, GameResult, Message, SpecialDay } from '../types'
import { dayKey } from '../lib/dates'
import { specialToday, type TodaySpecial } from '../lib/specialDays'
import type { TavlaMatch } from '../lib/games/tavlaMatch'

export type GlobalKind = 'event' | 'note' | 'answer' | 'special' | 'game' | 'tavla'

export interface GlobalRow {
  id: string
  workspace: string
  kind: GlobalKind
  data: ActivityEvent | Message | Answer | SpecialDay | GameResult | TavlaMatch
}

// Data read across workspaces, kept apart from the open workspace's stores: both people's history
// (for the shared streak), messages and answers to the day's question.
interface GlobalState {
  rows: Record<string, GlobalRow>
  ready: boolean
  setAll: (rows: GlobalRow[]) => void
  put: (row: GlobalRow) => void
  drop: (id: string) => void
  reset: () => void
}

export const useGlobal = create<GlobalState>()((set) => ({
  rows: {},
  ready: false,
  // A refetch usually brings back exactly what is already here; keeping the old objects (and the old
  // map, when nothing changed) means nothing that reads them has to recompute or redraw.
  setAll: (incoming) =>
    set((s) => {
      const next: Record<string, GlobalRow> = {}
      let changed = !s.ready || Object.keys(s.rows).length !== incoming.length
      for (const r of incoming) {
        const old = s.rows[r.id]
        const same = old && old.workspace === r.workspace && old.kind === r.kind && JSON.stringify(old.data) === JSON.stringify(r.data)
        next[r.id] = same ? old : r
        if (!same) changed = true
      }
      return changed ? { rows: next, ready: true } : s
    }),
  put: (row) => set((s) => ({ rows: { ...s.rows, [row.id]: row } })),
  drop: (id) =>
    set((s) => {
      if (!s.rows[id]) return s
      const rows = { ...s.rows }
      delete rows[id]
      return { rows }
    }),
  reset: () => set({ rows: {}, ready: false }),
}))

/** Today's messages, oldest first. Earlier days' are deleted on load, and hidden until then. */
export function useTodaysMessages() {
  const rows = useGlobal((s) => s.rows)
  return useMemo(() => {
    const today = dayKey()
    return Object.values(rows)
      .filter((r) => r.kind === 'note')
      .map((r) => r.data as Message)
      .filter((m) => dayKey(new Date(m.createdAt)) === today)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }, [rows])
}

/** Answers to the question of `date`, by person id. */
export function useAnswers(date: string) {
  const rows = useGlobal((s) => s.rows)
  return useMemo(() => {
    const out: Record<string, Answer> = {}
    for (const r of Object.values(rows))
      if (r.kind === 'answer') {
        const a = r.data as Answer
        if (a.date === date) out[a.by] = a
      }
    return out
  }, [rows, date])
}

/** Every answer, for the list of earlier questions. */
export function useAllAnswers() {
  const rows = useGlobal((s) => s.rows)
  return useMemo(() => Object.values(rows).filter((r) => r.kind === 'answer').map((r) => r.data as Answer), [rows])
}

/** Both people's special days, soonest first. */
export function useSpecialDays() {
  const rows = useGlobal((s) => s.rows)
  return useMemo(
    () =>
      Object.values(rows)
        .filter((r) => r.kind === 'special')
        .map((r) => r.data as SpecialDay),
    [rows],
  )
}

/** The special day falling on today, if there is one. */
export function useTodaySpecial(): TodaySpecial | null {
  const days = useSpecialDays()
  const today = dayKey()
  return useMemo(() => specialToday(days, today), [days, today])
}

/** Finished games of both people, oldest first. */
export function useGameResults() {
  const rows = useGlobal((s) => s.rows)
  return useMemo(
    () =>
      Object.values(rows)
        .filter((r) => r.kind === 'game')
        .map((r) => r.data as GameResult)
        .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt)),
    [rows],
  )
}

/** Every tavla table, open or finished, oldest first. */
export function useTavlaMatches() {
  const rows = useGlobal((s) => s.rows)
  return useMemo(
    () =>
      Object.values(rows)
        .filter((r) => r.kind === 'tavla')
        .map((r) => r.data as TavlaMatch)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [rows],
  )
}
