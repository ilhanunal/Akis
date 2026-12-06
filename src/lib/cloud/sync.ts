// Keeps the stores of the open workspace in step with the `items` table.
// Stores stay the single API for the views: local edits are diffed and written out,
// remote edits arrive over Realtime and are applied without being written back.
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { StoreApi, UseBoundStore } from 'zustand'
import { useActivity } from '../../store/activity'
import { useCloud } from '../../store/cloud'
import { useHabits } from '../../store/habits'
import { usePages } from '../../store/pages'
import { useTasks } from '../../store/tasks'
import { useImages } from '../../store/images'
import { uid } from '../id'
import { supabase, type WorkspaceId } from './config'
import { cacheGet, cacheSet, debounced } from './cache'
import { useUI } from '../../store/ui'

type Kind = 'task' | 'page' | 'habit' | 'event' | 'image'
type Item = { id: string; createdAt?: string; date?: string }
interface Row {
  id: string
  workspace: WorkspaceId
  kind: Kind
  data: Item
  client_id: string | null
}

interface Source {
  kind: Kind
  store: UseBoundStore<StoreApi<object>>
  key: string
}

const SOURCES: Source[] = [
  { kind: 'task', store: useTasks as never, key: 'tasks' },
  { kind: 'page', store: usePages as never, key: 'pages' },
  { kind: 'habit', store: useHabits as never, key: 'habits' },
  { kind: 'event', store: useActivity as never, key: 'events' },
  { kind: 'image', store: useImages as never, key: 'images' },
]

const list = (s: Source) => (s.store.getState() as Record<string, Item[]>)[s.key]
const setList = (s: Source, items: Item[]) => s.store.setState({ [s.key]: items })

/** Identifies this tab, so our own writes echoed back by Realtime are ignored. */
const CLIENT_ID = uid()

let workspace: WorkspaceId | null = null
/** Whether the stores hold what the database returned for `workspace` (not only the device's copy). */
let fresh = false
let applyingRemote = false
let channel: RealtimeChannel | null = null
type Pending = { kind: Kind; workspace: WorkspaceId; data: Item | null }
/** Latest unsaved state per item id; `null` data means delete. */
const pending = new Map<string, Pending>()
/** The batch being written right now. */
let inflight = new Map<string, Pending>()
let flushTimer: ReturnType<typeof setTimeout> | undefined
let flushing = false

// Unsaved edits are also kept on the device, so ones made offline survive closing the app and are
// sent the next time there is a connection.
const PENDING_KEY = 'pending'
const keepPending = debounced(() => void cacheSet(PENDING_KEY, [...inflight, ...pending]), 300)
const restored = cacheGet<[string, Pending][]>(PENDING_KEY).then((saved) => {
  for (const [id, p] of saved ?? []) if (!pending.has(id)) pending.set(id, p)
})

function applyRemote(fn: () => void) {
  applyingRemote = true
  try {
    fn()
  } finally {
    applyingRemote = false
  }
}

function scheduleFlush(delay = 500) {
  clearTimeout(flushTimer)
  flushTimer = setTimeout(flush, delay)
  useCloud.getState().setSync('saving')
}

async function flush() {
  if (!supabase || flushing || pending.size === 0) {
    if (pending.size === 0) useCloud.getState().setSync('saved')
    return
  }
  flushing = true
  const batch = new Map(pending)
  inflight = batch
  pending.clear()
  const upserts = [...batch].filter(([, p]) => p.data).map(([id, p]) => ({
    id,
    workspace: p.workspace,
    kind: p.kind,
    data: p.data,
    client_id: CLIENT_ID,
  }))
  const deletes = [...batch].filter(([, p]) => !p.data).map(([id]) => id)
  try {
    if (upserts.length) {
      const { error } = await supabase.from('items').upsert(upserts)
      if (error) throw error
    }
    if (deletes.length) {
      const { error } = await supabase.from('items').delete().in('id', deletes)
      if (error) throw error
    }
    flushing = false
    inflight = new Map()
    keepPending()
    if (pending.size) scheduleFlush(0)
    else useCloud.getState().setSync('saved')
  } catch (err) {
    if (navigator.onLine) console.error('Akış: kaydedilemedi', err)
    // Put the batch back unless a newer edit of the same item is already waiting.
    for (const [id, p] of batch) if (!pending.has(id)) pending.set(id, p)
    inflight = new Map()
    flushing = false
    useCloud.getState().setSync('error')
    clearTimeout(flushTimer)
    flushTimer = setTimeout(flush, 5000)
  }
}

/** Immutable updates mean a changed item is a new object, so a reference check finds every edit. */
function watch(source: Source) {
  source.store.subscribe((state, prev) => {
    if (applyingRemote || !workspace) return
    const next = (state as Record<string, Item[]>)[source.key]
    const before = (prev as Record<string, Item[]>)[source.key]
    if (next === before) return
    const old = new Map(before.map((i) => [i.id, i]))
    const ids = new Set<string>()
    for (const item of next) {
      ids.add(item.id)
      if (old.get(item.id) !== item) pending.set(item.id, { kind: source.kind, workspace, data: item })
    }
    for (const item of before) if (!ids.has(item.id)) pending.set(item.id, { kind: source.kind, workspace, data: null })
    keepPending()
    scheduleFlush()
  })
}
SOURCES.forEach(watch)

const snapshotKey = (ws: WorkspaceId) => `ws-${ws}`

/** Keeps the device's copy of the open workspace up to date, a moment after things settle. */
const saveSnapshot = debounced(() => {
  if (!workspace || !fresh) return
  const snap: Partial<Record<Kind, Item[]>> = {}
  for (const s of SOURCES) snap[s.kind] = list(s)
  void cacheSet(snapshotKey(workspace), snap)
}, 1500)
SOURCES.forEach((s) => s.store.subscribe(() => saveSnapshot()))

const sortKey = (i: Item) => i.createdAt ?? i.date ?? ''

function receive(row: Row) {
  if (row.client_id === CLIENT_ID || pending.has(row.id) || row.workspace !== workspace) return
  const source = SOURCES.find((s) => s.kind === row.kind)
  if (!source) return
  const items = list(source)
  const at = items.findIndex((i) => i.id === row.id)
  applyRemote(() =>
    setList(source, at === -1 ? [...items, row.data] : items.map((i, n) => (n === at ? row.data : i))),
  )
}

/** Puts this workspace's unsaved edits (some perhaps from an earlier, offline session) into the stores. */
function overlayPending(ws: WorkspaceId) {
  for (const source of SOURCES) {
    const mine = [...pending].filter(([, p]) => p.workspace === ws && p.kind === source.kind)
    if (!mine.length) continue
    let items = list(source)
    for (const [id, p] of mine) {
      const at = items.findIndex((i) => i.id === id)
      if (!p.data) items = items.filter((i) => i.id !== id)
      else if (at === -1) items = [...items, p.data]
      else if (items[at] !== p.data) items = items.map((i, n) => (n === at ? p.data! : i))
    }
    if (items !== list(source)) setList(source, items)
  }
}

function receiveDelete(id: string) {
  if (pending.has(id)) return
  for (const source of SOURCES) {
    const items = list(source)
    if (items.some((i) => i.id === id)) applyRemote(() => setList(source, items.filter((i) => i.id !== id)))
  }
}

async function fetchWorkspace(ws: WorkspaceId) {
  if (!supabase) return
  const { data, error } = await supabase.from('items').select('id, workspace, kind, data, client_id').eq('workspace', ws)
  if (error) throw error
  if (workspace !== ws) return // switched again while loading
  const rows = data as Row[]
  fresh = true
  applyRemote(() => {
    for (const source of SOURCES) {
      const current = list(source)
      const known = new Map(current.map((i) => [i.id, i]))
      // Items that came back unchanged keep their old object, so only what really changed is redrawn.
      const fresh = rows
        .filter((r) => r.kind === source.kind && !pending.has(r.id))
        .map((r) => {
          const old = known.get(r.data.id)
          return old && JSON.stringify(old) === JSON.stringify(r.data) ? old : r.data
        })
      // Keep local items that are still waiting to be saved.
      const unsaved = current.filter((i) => pending.get(i.id)?.data)
      const next = [...fresh, ...unsaved].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
      if (next.length !== current.length || next.some((item, n) => item !== current[n])) setList(source, next)
    }
    overlayPending(ws)
  })
  saveSnapshot()
}

/** Switches every store to the given workspace and starts listening for the other person's edits. */
export async function openWorkspace(ws: WorkspaceId) {
  if (!supabase) return
  const cloud = useCloud.getState()
  workspace = ws
  fresh = false
  useCloud.setState({ loading: true, loaded: null })
  if (channel) void supabase.removeChannel(channel)
  applyRemote(() => SOURCES.forEach((s) => setList(s, [])))
  await restored
  if (pending.size) scheduleFlush(0)

  // Draw the device's copy straight away; the database's answer replaces it when it arrives.
  let fromCache = false
  void cacheGet<Partial<Record<Kind, Item[]>>>(snapshotKey(ws)).then((snap) => {
    if (!snap || workspace !== ws || fresh) return
    applyRemote(() => {
      SOURCES.forEach((s) => setList(s, snap[s.kind] ?? []))
      overlayPending(ws)
    })
    fromCache = true
    useCloud.setState({ loading: false, loaded: ws })
  })

  channel = supabase
    .channel(`items-${ws}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'items', filter: `workspace=eq.${ws}` }, (p) =>
      receive(p.new as Row),
    )
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'items', filter: `workspace=eq.${ws}` }, (p) =>
      receive(p.new as Row),
    )
    // Delete events can't be filtered; ids from other workspaces simply aren't found.
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'items' }, (p) => {
      const id = (p.old as { id?: string }).id
      if (id) receiveDelete(id)
    })
    .subscribe()

  try {
    await fetchWorkspace(ws)
    if (workspace === ws) {
      cloud.setError('')
      useCloud.setState({ loaded: ws })
    }
  } catch (err) {
    console.error('Akış: yüklenemedi', err)
    // With the device's copy on screen the app stays usable; edits are saved once the connection is back.
    if (fromCache && workspace === ws) useUI.getState().toast('Çevrimdışı: son kaydedilen hâli gösteriliyor.')
    else cloud.setError('Veriler yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.')
  } finally {
    if (workspace === ws) cloud.setLoading(false)
  }
}

export function closeWorkspace() {
  workspace = null
  fresh = false
  useCloud.setState({ loaded: null })
  if (channel && supabase) void supabase.removeChannel(channel)
  channel = null
  applyRemote(() => SOURCES.forEach((s) => setList(s, [])))
}

export const hasUnsaved = () => pending.size > 0 || flushing

if (typeof window !== 'undefined') {
  // Realtime can miss events while a laptop sleeps or a phone is in the background; after a longer
  // absence, catch up on return. A quick glance at another app keeps the live connection.
  let hiddenAt = 0
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now()
      void flush()
    } else if (workspace && Date.now() - hiddenAt > 15_000) void fetchWorkspace(workspace).catch(() => {})
  })
  window.addEventListener('offline', () =>
    useUI.getState().toast('Çevrimdışısın. Değişiklikler bu cihazda saklanıyor, bağlantı gelince gönderilecek.'),
  )
  window.addEventListener('online', () => {
    if (!pending.size) return
    useUI.getState().toast('Bağlantı geldi, değişiklikler gönderiliyor.')
    scheduleFlush(0)
  })
  window.addEventListener('beforeunload', (e) => {
    // Offline the edits are already kept on the device; there is nothing to wait for.
    if (!hasUnsaved() || !navigator.onLine) return
    void flush()
    e.preventDefault()
  })
}
