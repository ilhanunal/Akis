import { useMemo } from 'react'
import type { ActivityEvent } from '../types'
import { useGlobal } from '../store/global'
import { useActivity } from '../store/activity'
import { useCloud } from '../store/cloud'
import { PEOPLE } from './cloud/config'
import { computeSky, type SkyState } from './sky'
import { dayKey } from './dates'

const counts = (e: ActivityEvent) => e.type === 'task_done' || e.type === 'habit_done'

/**
 * The shared sky, from both people's history. The open workspace uses its local events, so ticking
 * something lights the star at once rather than after the save round trip.
 */
export function useSky(): SkyState | null {
  const rows = useGlobal((s) => s.rows)
  const ready = useGlobal((s) => s.ready)
  const local = useActivity((s) => s.events)
  // Only trust the local stores once they hold the open workspace, not mid-switch.
  const open = useCloud((s) => s.loaded)
  const today = dayKey()

  return useMemo(() => {
    if (!ready) return null
    const active: Record<string, Set<string>> = Object.fromEntries(PEOPLE.map((p) => [p.id, new Set<string>()]))
    for (const r of Object.values(rows)) {
      if (r.kind !== 'event' || r.workspace === open || !active[r.workspace]) continue
      const e = r.data as ActivityEvent
      if (counts(e)) active[r.workspace].add(e.date)
    }
    if (open && active[open]) for (const e of local) if (counts(e)) active[open].add(e.date)
    return computeSky(
      active,
      PEOPLE.map((p) => p.id),
      today,
    )
  }, [rows, ready, local, open, today])
}
