// A copy of the last data seen from the database, kept on this device so the app can draw at once on
// open and catch up with the database in the background. IndexedDB, because pages can outgrow
// localStorage's few megabytes. Every failure is silent: without the cache the app just waits for the
// network, as it always did.

const DB = 'akis-cache'
const STORE = 'kv'

let opening: Promise<IDBDatabase | null> | null = null

function open() {
  opening ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return opening
}

export async function cacheGet<T>(key: string): Promise<T | undefined> {
  const db = await open()
  if (!db) return undefined
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE).objectStore(STORE).get(key)
      req.onsuccess = () => resolve(req.result as T | undefined)
      req.onerror = () => resolve(undefined)
    } catch {
      resolve(undefined)
    }
  })
}

export async function cacheSet(key: string, value: unknown) {
  const db = await open()
  if (!db) return
  try {
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(value, key)
  } catch {
    /* quota or a value that can't be cloned: skip this copy */
  }
}

/** Forgets everything, so the next person to sign in on this device never sees the previous one's data. */
export async function cacheClear() {
  const db = await open()
  if (!db) return
  try {
    db.transaction(STORE, 'readwrite').objectStore(STORE).clear()
  } catch {
    /* nothing to clear */
  }
}

/** Runs `fn` once things have been quiet for `ms`; flushes straight away when the page is hidden. */
export function debounced(fn: () => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const run = () => {
    clearTimeout(timer)
    timer = undefined
    fn()
  }
  if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && timer) run()
    })
  return () => {
    clearTimeout(timer)
    timer = setTimeout(run, ms)
  }
}
