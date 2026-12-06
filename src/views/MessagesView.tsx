import { useCloud } from '../store/cloud'
import { otherThan } from '../lib/cloud/config'
import { Messages } from '../components/cloud/Messages'
import { StepsCard } from '../components/cloud/Steps'

/** On a phone, today's messages and steps get their own tab instead of crowding the Today screen. */
export function MessagesView() {
  const me = useCloud((s) => s.person)
  if (!me) return null
  const other = otherThan(me)
  return (
    <div className="mx-auto max-w-xl space-y-10">
      <h1 className="-mb-4 font-display text-3xl font-medium tracking-tight">{other.name} ile</h1>
      <Messages me={me} />
      <StepsCard owner={me} me={me} />
    </div>
  )
}
