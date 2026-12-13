import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../../../lib/cloud/config'
import type { Live } from './Table'

/**
 * A live line between the two screens at one table: who is looking at it right now, and the moves of a
 * turn as they are made, before the turn is saved. Nothing here is stored.
 */
export function useTableChannel(tableId: string | undefined, me: string) {
  const [here, setHere] = useState<Record<string, boolean>>({})
  const [live, setLive] = useState<Live | null>(null)
  const channel = useRef<RealtimeChannel | null>(null)
  const lastSent = useRef<Live | null>(null)

  useEffect(() => {
    setHere({})
    setLive(null)
    if (!supabase || !tableId) return
    const db = supabase
    const ch = db.channel(`tavla:${tableId}`, { config: { presence: { key: me }, broadcast: { self: false } } })
    const visible = () => document.visibilityState === 'visible'
    ch.on('presence', { event: 'sync' }, () => {
      const out: Record<string, boolean> = {}
      for (const [who, metas] of Object.entries(ch.presenceState<{ visible: boolean }>())) out[who] = metas.some((m) => m.visible)
      setHere(out)
    })
      // Someone who comes back in the middle of a turn gets the moves made so far.
      .on('presence', { event: 'join' }, ({ key }) => {
        if (key !== me && lastSent.current) void ch.send({ type: 'broadcast', event: 'live', payload: lastSent.current })
      })
      .on('broadcast', { event: 'live' }, ({ payload }) => setLive(payload as Live))
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void ch.track({ visible: visible() })
      })
    const onVisibility = () => void ch.track({ visible: visible() })
    document.addEventListener('visibilitychange', onVisibility)
    channel.current = ch
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      channel.current = null
      void db.removeChannel(ch)
    }
  }, [tableId, me])

  const send = useCallback((l: Live) => {
    lastSent.current = l
    void channel.current?.send({ type: 'broadcast', event: 'live', payload: l })
  }, [])

  return { here, live, send }
}
