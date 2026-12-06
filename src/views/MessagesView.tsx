import { useCloud } from '../store/cloud'
import { otherThan } from '../lib/cloud/config'
import { Messages } from '../components/cloud/Messages'

/** On a phone, today's messages get their own tab instead of crowding the Today screen. */
export function MessagesView() {
  const me = useCloud((s) => s.person)
  if (!me) return null
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 font-display text-3xl font-medium tracking-tight">{otherThan(me).name} ile</h1>
      <Messages me={me} docked />
    </div>
  )
}
