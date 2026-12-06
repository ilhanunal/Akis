import { useEffect, useState } from 'react'
import { useTodaysMessages } from '../store/global'

const KEY = 'akis-messages-seen'
const EVENT = 'akis-messages-seen'

/** Remembers on this device that today's messages up to now were seen. */
export function markMessagesSeen() {
  localStorage.setItem(KEY, new Date().toISOString())
  window.dispatchEvent(new Event(EVENT))
}

/** Today's messages from the other person that arrived after this device last showed the chat. */
export function useUnread(me: string | null | undefined) {
  const messages = useTodaysMessages()
  const [seen, setSeen] = useState(() => localStorage.getItem(KEY) ?? '')
  useEffect(() => {
    const update = () => setSeen(localStorage.getItem(KEY) ?? '')
    window.addEventListener(EVENT, update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener(EVENT, update)
      window.removeEventListener('storage', update)
    }
  }, [])
  if (!me) return 0
  return messages.filter((m) => m.by !== me && m.createdAt > seen).length
}
