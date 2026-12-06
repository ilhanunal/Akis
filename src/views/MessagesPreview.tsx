import { useEffect } from 'react'
import { Messages } from '../components/cloud/Messages'
import { useGlobal } from '../store/global'

const SAMPLE = [
  'Günaydın ☀️',
  'Günaydın! Bugün ne yapıyorsun?',
  'Sabah toplantı var, öğleden sonra boşum',
  'Akşam yürüyüşe çıkalım mı?',
  'Olur, saat kaçta?',
  'Yedi gibi?',
  'Tamam 👍',
  'Bu arada market listesine süt ekledim',
  'Gördüm, ekmek de alayım mı?',
  'Al lütfen',
  'Toplantı uzadı, biraz geç kalabilirim',
  'Sorun değil, bekliyorum',
  'Çıktım, yoldayım',
  'Ben de hazırım 😊',
]

/** Dev only: the phone's Messages tab without signing in, filled with sample messages kept in memory. */
export function MessagesPreview() {
  useEffect(() => {
    const start = Date.now() - SAMPLE.length * 9 * 60_000
    const ids = SAMPLE.map((text, i) => {
      const id = `preview-${i}`
      useGlobal.getState().put({
        id,
        workspace: 'ortak',
        kind: 'note',
        data: { id, text, by: i % 2 ? 'sedef' : 'ilhan', createdAt: new Date(start + i * 9 * 60_000).toISOString() },
      })
      return id
    })
    return () => ids.forEach((id) => useGlobal.getState().drop(id))
  }, [])
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 font-display text-3xl font-medium tracking-tight">Sedef ile</h1>
      <Messages me="ilhan" docked />
    </div>
  )
}
