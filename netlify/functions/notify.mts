// POST /.netlify/functions/notify — called by the app right after a message or a nudge.
// The caller must be signed in as one of the two people; the message goes to the other one.
import { PEOPLE, personByEmail } from '../../src/lib/cloud/people'
import { asUser, devicesOf, sendTo, type Message } from '../lib/push'

type Event =
  | { type: 'note'; text: string }
  | { type: 'nudge'; text?: string }
  | { type: 'tavla'; what: 'invite' | 'join' | 'turn' | 'end'; text?: string }
  | { type: 'test' }

const clip = (s: unknown, n: number) => String(s ?? '').trim().slice(0, n)

export default async (req: Request) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return new Response('Unauthorized', { status: 401 })

  const db = asUser(token)
  const { data, error } = await db.auth.getUser(token)
  const me = personByEmail(data.user?.email)
  if (error || !me) return new Response('Unauthorized', { status: 401 })

  let event: Event
  try {
    event = await req.json()
  } catch {
    return new Response('Bad request', { status: 400 })
  }

  const other = PEOPLE.find((p) => p.id !== me.id)!
  let target: string = other.id
  let pref: 'notes' | 'nudges' | 'games' | null
  let message: Message
  if (event.type === 'note') {
    pref = 'notes'
    message = { title: `${me.name} bir mesaj gönderdi`, body: clip(event.text, 160), url: '/mesajlar', tag: 'note' }
  } else if (event.type === 'nudge') {
    pref = 'nudges'
    message = {
      title: `${me.name} seni dürttü 👉`,
      body: clip(event.text, 100) || "Akış'a bir göz atmak ister misin?",
      url: '/',
      tag: 'nudge',
    }
  } else if (event.type === 'tavla') {
    pref = 'games'
    const text = clip(event.text, 120)
    const url = '/oyunlar/tavla'
    if (event.what === 'invite')
      message = {
        title: `${me.name} seni tavlaya çağırıyor 🎲`,
        body: `Masa hazır${text ? ` (${text})` : ''}. Gel, zarlar seni bekliyor.`,
        url,
        tag: 'tavla',
      }
    else if (event.what === 'join') message = { title: `${me.name} masaya oturdu`, body: 'Tavla başladı, ilk zarlar atıldı.', url, tag: 'tavla' }
    else if (event.what === 'turn') message = { title: 'Tavlada sıra sende', body: text || `${me.name} hamlesini yaptı.`, url, tag: 'tavla' }
    else if (event.what === 'end') message = { title: 'Tavla bitti', body: text || 'Sonuca bir bak.', url, tag: 'tavla' }
    else return new Response('Bad request', { status: 400 })
  } else if (event.type === 'test') {
    target = me.id
    pref = null
    message = { title: 'Bildirimler açık', body: 'Akış bildirimleri bu cihaza ulaşıyor.', url: '/ayarlar', tag: 'test' }
  } else {
    return new Response('Bad request', { status: 400 })
  }

  const devices = (await devicesOf(db, target)).filter((d) => !pref || d.prefs?.[pref] !== false)
  const sent = await sendTo(db, devices, message)
  return Response.json({ sent })
}
