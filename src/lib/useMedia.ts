import { useSyncExternalStore } from 'react'

const PHONE = '(max-width: 767px)'

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
  )
}

/**
 * True below Tailwind's `md` breakpoint. Use it where a phone should not even mount something
 * (hiding with CSS would still run it, for example marking messages as read).
 */
export const useIsPhone = () => useMedia(PHONE)
