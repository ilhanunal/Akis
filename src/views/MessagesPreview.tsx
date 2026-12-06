import { Messages } from '../components/cloud/Messages'

/** Dev only: the phone's Messages tab without signing in, to check its layout. */
export function MessagesPreview() {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 font-display text-3xl font-medium tracking-tight">Sedef ile</h1>
      <Messages me="ilhan" docked />
    </div>
  )
}
