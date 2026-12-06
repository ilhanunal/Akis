// Small things the rest of the app needs about the beach without loading three.js.
import { useSyncExternalStore } from 'react'

export function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

// Only one beach runs at a time: while one is open full screen, the small preview steps aside.
let fullOpen = 0
const listeners = new Set<() => void>()
export function setBeachFull(open: boolean) {
  fullOpen = Math.max(0, fullOpen + (open ? 1 : -1))
  for (const l of listeners) l()
}
export function useBeachFull() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => fullOpen > 0,
  )
}
