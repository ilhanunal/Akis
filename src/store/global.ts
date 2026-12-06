import { useMemo } from 'react'
import { create } from 'zustand'
import type { ActivityEvent, Answer, Message } from '../types'
import { dayKey } from '../lib/dates'

/** Steps walked on one day, kept in the walker's workspace. */
export interface StepsEntry {
  id: string
  date: string // YYYY-MM-DD
  count: number
  updatedAt: string
}

export type GlobalKind = 'event' | 'steps' | 'note' | 'answer'

export interface GlobalRow {
  id: string
  workspace: string
  kind: GlobalKind
  data: ActivityEvent | StepsEntry | Message | Answer
}

// Data read across workspaces, kept apart from the open workspace's stores: both people's history
// (for the shared streak), steps, messages and answers to the day's question.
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

/** Day → steps for one person. */
export function useStepsOf(owner: string) {
  const rows = useGlobal((s) => s.rows)
  return useMemo(() => {
    const byDay = new Map<string, number>()
    for (const r of Object.values(rows))
      if (r.kind === 'steps' && r.workspace === owner) {
        const e = r.data as StepsEntry
        byDay.set(e.date, e.count)
      }
    return byDay
  }, [rows, owner])
}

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
