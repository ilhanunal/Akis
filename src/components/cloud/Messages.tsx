import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ImagePlus, Loader2, SendHorizontal, Trash2 } from 'lucide-react'
import type { Message } from '../../types'
import { SHARED, otherThan, personOf } from '../../lib/cloud/config'
import { removeRow, saveRow } from '../../lib/cloud/global'
import { notify } from '../../lib/cloud/push'
import { IMAGE_BUCKET, signedUrl, uploadLoose, useSignedSrc } from '../../lib/images'
import { fmt } from '../../lib/dates'
import { uid } from '../../lib/id'
import { supabase } from '../../lib/cloud/config'
import { useTodaysMessages } from '../../store/global'
import { useUI } from '../../store/ui'
import { Lightbox } from '../images/Lightbox'
import { imageFiles } from '../images/ImagePicker'
import { markMessagesSeen } from '../../lib/useUnread'
import { useIsPhone } from '../../lib/useMedia'

/** How many of today's messages show before "earlier messages". */
const VISIBLE = 5

function Photo({ path, onOpen }: { path: string; onOpen: () => void }) {
  const src = useSignedSrc(path)
  return (
    <button onClick={onOpen} className="mb-1 block overflow-hidden rounded-md" aria-label="Fotoğrafı büyüt">
      {src ? <img src={src} alt="" className="max-h-56 w-full object-cover" /> : <span className="block h-32 w-48 bg-black/10" />}
    </button>
  )
}

function Bubble({ m, me, onOpen }: { m: Message; me: string; onOpen: (path: string) => void }) {
  const mine = m.by === me
  return (
    <li className={`group flex items-end gap-1.5 ${mine ? 'flex-row-reverse' : ''}`}>
      <div
        className={`max-w-[85%] px-3 py-2 text-[14px] leading-snug ${
          mine ? 'rounded-[14px_14px_4px_14px] bg-accent-soft' : 'rounded-[14px_14px_14px_4px] border border-line bg-surface'
        }`}
      >
        {m.image && <Photo path={m.image} onOpen={() => onOpen(m.image!)} />}
        {m.text && <span className="whitespace-pre-wrap break-words">{m.text}</span>}
        <time dateTime={m.createdAt} className="ml-2 align-baseline text-[11px] text-muted">
          {fmt(m.createdAt, 'HH:mm')}
        </time>
      </div>
      {mine && (
        <button
          onClick={() => {
            void removeRow(m.id)
            if (m.image) void supabase?.storage.from(IMAGE_BUCKET).remove([m.image])
          }}
          className="rounded p-1 text-faint hover:text-danger md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
          aria-label="Mesajı sil"
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
    </li>
  )
}

/** Height of the phone's bottom tab bar, so a docked composer sits right on top of it. */
function useTabBarHeight(on: boolean) {
  const [h, setH] = useState(0)
  useEffect(() => {
    if (!on) return
    const bar = document.querySelector<HTMLElement>('nav[aria-label="Sekmeler"]')
    if (!bar) return
    const ro = new ResizeObserver(() => setH(bar.offsetHeight))
    ro.observe(bar)
    setH(bar.offsetHeight)
    return () => ro.disconnect()
  }, [on])
  return h
}

/**
 * Today's messages between the two of you. Each new day starts empty: older messages are deleted.
 * On a computer the last five show. With `docked` on a phone it works like a chat app: every message
 * of the day in a list that scrolls up, the newest at the bottom, above a box fixed to the bottom.
 */
export function Messages({ me, docked = false }: { me: string; docked?: boolean }) {
  const isPhone = useIsPhone()
  const chat = docked && isPhone
  const barHeight = useTabBarHeight(chat)
  const messages = useTodaysMessages()
  const other = otherThan(me)
  const [draft, setDraft] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [sending, setSending] = useState(false)
  const [viewing, setViewing] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLDivElement>(null)
  /** In the chat: whether the list is scrolled to the bottom, so new messages and photos keep it there. */
  const atBottom = useRef(true)
  const [chatHeight, setChatHeight] = useState<number>()
  const toast = useUI((s) => s.toast)
  const hidden = showAll || chat ? 0 : Math.max(0, messages.length - VISIBLE)
  const shown = messages.slice(hidden)

  // Keep the newest message in view as they arrive; whatever is on screen counts as read.
  useEffect(() => {
    const el = chat ? scrollRef.current : listRef.current
    if (el) el.scrollTop = el.scrollHeight
    atBottom.current = true
    markMessagesSeen()
  }, [messages.length, chat])

  // The chat fills the screen from its top down to the box for writing.
  useLayoutEffect(() => {
    if (!chat) return
    const fit = () => {
      const el = scrollRef.current
      const box = composerRef.current
      if (!el || !box) return
      const top = el.getBoundingClientRect().top + window.scrollY
      setChatHeight(Math.max(160, window.innerHeight - top - barHeight - box.offsetHeight - 8))
    }
    fit()
    const ro = new ResizeObserver(fit)
    if (composerRef.current) ro.observe(composerRef.current)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [chat, barHeight])

  // Photos load after their bubble is drawn: stay at the bottom while they do.
  useEffect(() => {
    if (!chat || !innerRef.current) return
    const ro = new ResizeObserver(() => {
      const el = scrollRef.current
      if (el && atBottom.current) el.scrollTop = el.scrollHeight
    })
    ro.observe(innerRef.current)
    return () => ro.disconnect()
  }, [chat])

  const post = (text: string, image?: string) => {
    const m: Message = { id: uid(), text, by: me, createdAt: new Date().toISOString(), ...(image ? { image } : {}) }
    void saveRow(SHARED, 'note', m)
    void notify({ type: 'note', text: text || '📷 Fotoğraf' })
  }

  const send = () => {
    if (!draft.trim()) return
    post(draft.trim())
    setDraft('')
  }

  const sendPhoto = async (file?: File) => {
    if (!file) return
    setSending(true)
    try {
      post(draft.trim(), await uploadLoose(file, `${SHARED}/mesaj`))
      setDraft('')
    } catch (err) {
      toast((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  return (
    <section aria-labelledby="messages" className="border-t border-ink pt-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="messages" className="label">
          Bugünün mesajları
        </h2>
        <span className="text-xs text-muted">gece yarısı silinir</span>
      </div>

      {hidden > 0 && (
        <button onClick={() => setShowAll(true)} className="mt-2 text-xs text-accent hover:underline">
          Önceki {hidden} mesajı göster
        </button>
      )}
      {showAll && messages.length > VISIBLE && (
        <button onClick={() => setShowAll(false)} className="mt-2 text-xs text-accent hover:underline">
          Yalnızca son {VISIBLE} mesajı göster
        </button>
      )}

      {chat ? (
        <div
          ref={scrollRef}
          style={{ height: chatHeight }}
          onScroll={(e) => {
            const el = e.currentTarget
            atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
          }}
          className="mt-2 flex flex-col overflow-y-auto overscroll-contain"
        >
          {/* Pushes a short conversation down, so it starts just above the box like in a chat app. */}
          <div ref={innerRef} className="mt-auto pb-1">
            {messages.length === 0 ? (
              <p className="py-3 text-center text-sm text-muted">Bugün henüz mesaj yok. {other.to} bir şey yaz.</p>
            ) : (
              <ul className="space-y-1.5">
                {shown.map((m) => (
                  <Bubble key={m.id} m={m} me={me} onOpen={setViewing} />
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : messages.length === 0 ? (
        <p className="py-3 text-sm text-muted">Bugün henüz mesaj yok. {other.to} bir şey yaz.</p>
      ) : (
        <ul ref={listRef} className={`mt-2 space-y-1.5 ${showAll ? 'max-h-96 overflow-y-auto pr-1' : ''}`}>
          {shown.map((m) => (
            <Bubble key={m.id} m={m} me={me} onOpen={setViewing} />
          ))}
        </ul>
      )}

      <div
        ref={composerRef}
        className={chat ? 'fixed inset-x-0 z-20 border-t border-line bg-bg/95 px-3 py-2' : ''}
        style={chat ? { bottom: barHeight } : undefined}
      >
      <div
        className={`flex items-end gap-1.5 rounded-md border border-line bg-surface px-2 py-1.5 focus-within:border-accent ${chat ? '' : 'mt-3'}`}
        onPaste={(e) => {
          const [file] = imageFiles(e.clipboardData)
          if (file) {
            e.preventDefault()
            void sendPhoto(file)
          }
        }}
      >
        <button
          onClick={() => fileRef.current?.click()}
          disabled={sending}
          className="grid size-8 shrink-0 place-items-center rounded text-muted hover:bg-sunken hover:text-ink"
          aria-label="Fotoğraf gönder"
          title="Fotoğraf gönder"
        >
          {sending ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void sendPhoto(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          rows={1}
          placeholder={`${other.to} yaz`}
          aria-label="Mesaj yaz"
          className="field-sizing-content max-h-32 min-h-8 w-full resize-none bg-transparent py-1 text-sm outline-none placeholder:text-faint"
        />
        <button
          onClick={send}
          disabled={!draft.trim()}
          className="grid size-8 shrink-0 place-items-center rounded bg-accent text-accent-ink disabled:opacity-40"
          aria-label="Gönder"
        >
          <SendHorizontal className="size-4" />
        </button>
      </div>
      </div>

      {viewing && (
        <Lightbox
          onClose={() => setViewing(null)}
          items={[{ name: `${personOf(messages.find((m) => m.image === viewing)?.by)?.name ?? ''} fotoğrafı`.trim(), src: () => signedUrl(viewing) }]}
        />
      )}
    </section>
  )
}
