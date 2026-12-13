// Loads data that is read across workspaces (both people's history, messages, answers, games),
// follows changes live, and writes the rows that don't belong to the open workspace's stores.
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useGlobal, type GlobalKind, type GlobalRow } from '../../store/global'
import { useUI } from '../../store/ui'
import type { Message } from '../../types'
import { dayKey } from '../dates'
import { SHARED, supabase } from './config'
import { cacheGet, cacheSet, debounced } from './cache'
import { IMAGE_BUCKET } from '../images'

const PAGE = 1000
const KINDS: GlobalKind[] = ['event', 'note', 'answer', 'special', 'game', 'tavla']
let channel: RealtimeChannel | null = null
let fresh = false

/** The device's copy of the shared rows, so the streak and messages draw before the network answers. */
const saveGlobal = debounced(() => {
  if (channel && fresh) void cacheSet('global', Object.values(useGlobal.getState().rows))
}, 1500)
useGlobal.subscribe(() => saveGlobal())

async function fetchAll() {
  if (!supabase) return
  const rows: GlobalRow[] = []
  // PostgREST caps a response at 1000 rows, so read the history in pages.
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('items')
      .select('id, workspace, kind, data')
      .in('kind', KINDS)
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data as GlobalRow[]))
    if (data.length < PAGE) break
  }
  useGlobal.getState().setAll(rows)
  fresh = true
  saveGlobal()
  void purgeOldMessages()
  void deleteLegacySharedTasks()
}

/** Messages only last the day they were written: anything older is deleted, with its photo. */
async function purgeOldMessages() {
  if (!supabase) return
  const today = dayKey()
  const old = Object.values(useGlobal.getState().rows).filter(
    (r) => r.kind === 'note' && dayKey(new Date((r.data as Message).createdAt)) < today,
  )
  if (!old.length) return
  const photos = old.map((r) => (r.data as Message).image).filter((p): p is string => !!p)
  const { error } = await supabase
    .from('items')
    .delete()
    .in('id', old.map((r) => r.id))
  if (error) return console.error('Akış: eski mesajlar silinemedi', error)
  old.forEach((r) => useGlobal.getState().drop(r.id))
  if (photos.length) await supabase.storage.from(IMAGE_BUCKET).remove(photos)
}

const LEGACY_DONE = 'akis-legacy-shared-tasks-deleted'

/**
 * The shared workspace is gone; its tasks were deleted at the user's request (2026-12-06). Runs once per
 * device, and a second run finds nothing to delete.
 */
async function deleteLegacySharedTasks() {
  if (!supabase || localStorage.getItem(LEGACY_DONE)) return
  const { error } = await supabase.from('items').delete().eq('workspace', SHARED).eq('kind', 'task')
  if (error) return console.error('Akış: eski ortak görevler silinemedi', error)
  localStorage.setItem(LEGACY_DONE, '1')
}

/** Switching away and straight back keeps the live connection; only a longer absence needs a catch-up. */
const CATCH_UP_AFTER_MS = 15_000
let hiddenAt = 0

const refresh = () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now()
  else if (channel && Date.now() - hiddenAt > CATCH_UP_AFTER_MS) void fetchAll().catch(() => {})
}

const filter = `kind=in.(${KINDS.join(',')})`

export async function startGlobal() {
  if (!supabase || channel) return
  const { put, drop } = useGlobal.getState()
  channel = supabase
    .channel('global')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'items', filter }, (p) => put(p.new as GlobalRow))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'items', filter }, (p) => put(p.new as GlobalRow))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'items' }, (p) => {
      const id = (p.old as { id?: string }).id
      if (id) drop(id)
    })
    .subscribe()
  document.addEventListener('visibilitychange', refresh)
  void cacheGet<GlobalRow[]>('global').then((rows) => {
    if (rows && channel && !useGlobal.getState().ready) useGlobal.getState().setAll(rows)
  })
  try {
    await fetchAll()
  } catch (err) {
    console.error('Akış: ortak veriler yüklenemedi', err)
  }
}

export function stopGlobal() {
  if (channel && supabase) void supabase.removeChannel(channel)
  channel = null
  fresh = false
  document.removeEventListener('visibilitychange', refresh)
  useGlobal.getState().reset()
}

/** Shows the change at once, then saves it; puts things back if the save fails. */
export async function saveRow(owner: string, kind: GlobalKind, next: GlobalRow['data']) {
  if (!supabase) return false
  const { rows, put, drop } = useGlobal.getState()
  const before = rows[next.id]
  put({ id: next.id, workspace: owner, kind, data: next })
  const { error } = await supabase.from('items').upsert({ id: next.id, workspace: owner, kind, data: next })
  if (!error) return true
  console.error('Akış: kaydedilemedi', error)
  if (before) put(before)
  else drop(next.id)
  useUI.getState().toast('Kaydedilemedi. İnternet bağlantını kontrol et.')
  return false
}

export async function removeRow(id: string) {
  if (!supabase) return
  const { rows, put, drop } = useGlobal.getState()
  const before = rows[id]
  drop(id)
  const { error } = await supabase.from('items').delete().eq('id', id)
  if (!error) return
  console.error('Akış: silinemedi', error)
  if (before) put(before)
  useUI.getState().toast('Silinemedi. İnternet bağlantını kontrol et.')
}
