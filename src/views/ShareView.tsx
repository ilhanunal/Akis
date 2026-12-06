// Where "Share → Akış" from another app lands (Android, with Akış installed): turn what was shared
// into a task, a message or a page.
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FileText, MessageCircle, SquareKanban } from 'lucide-react'
import type { Message } from '../types'
import { useTasks } from '../store/tasks'
import { usePages } from '../store/pages'
import { useCloud } from '../store/cloud'
import { useUI } from '../store/ui'
import { cloudEnabled, otherThan, SHARED } from '../lib/cloud/config'
import { saveRow } from '../lib/cloud/global'
import { notify } from '../lib/cloud/push'
import { uid } from '../lib/id'
import { PageHeader } from '../components/common/PageHeader'

export function ShareView() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const addTask = useTasks((s) => s.addTask)
  const addPage = usePages((s) => s.addPage)
  const me = useCloud((s) => s.person)
  const toast = useUI((s) => s.toast)

  // Apps fill these in differently: a link often arrives inside `text`, a title sometimes not at all.
  const initial = useMemo(() => {
    const title = params.get('title')?.trim() ?? ''
    const text = params.get('text')?.trim() ?? ''
    const url = params.get('url')?.trim() ?? ''
    return [title, text, url && !text.includes(url) ? url : ''].filter(Boolean).join('\n')
  }, [params])
  const [content, setContent] = useState(initial)

  const lines = content.trim().split('\n')
  const head = lines[0]?.slice(0, 140) ?? ''
  const rest = lines.slice(1).join('\n').trim()
  const empty = !content.trim()
  const other = me ? otherThan(me) : null

  const btn = 'flex w-full items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3.5 text-left hover:bg-sunken disabled:opacity-50'

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Akış'a ekle" />
      <label className="label mb-1.5 block" htmlFor="shared">
        Paylaşılan
      </label>
      <textarea
        id="shared"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={5}
        placeholder="Paylaşılan metin ya da bağlantı"
        className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[15px] outline-none focus:border-accent"
      />
      <div className="mt-4 space-y-2">
        <button
          disabled={empty}
          className={btn}
          onClick={() => {
            addTask({ title: head, description: rest })
            toast('Görev eklendi')
            navigate('/pano', { replace: true })
          }}
        >
          <SquareKanban className="size-5 text-accent" />
          <span>
            <span className="block font-medium">Görev olarak ekle</span>
            <span className="block text-sm text-muted">Panoda "Yapılacak" sütununa</span>
          </span>
        </button>
        {cloudEnabled && me && other && (
          <button
            disabled={empty}
            className={btn}
            onClick={() => {
              const m: Message = { id: uid(), text: content.trim(), by: me, createdAt: new Date().toISOString() }
              void saveRow(SHARED, 'note', m)
              void notify({ type: 'note', text: m.text })
              navigate('/mesajlar', { replace: true })
            }}
          >
            <MessageCircle className="size-5 text-accent" />
            <span>
              <span className="block font-medium">{other.to} mesaj olarak gönder</span>
              <span className="block text-sm text-muted">Bugünün mesajlarına düşer</span>
            </span>
          </button>
        )}
        <button
          disabled={empty}
          className={btn}
          onClick={() => {
            const page = addPage(undefined, {
              title: head,
              content: rest ? rest.split('\n').map((line) => ({ type: 'paragraph', content: line })) : [],
            })
            navigate(`/sayfa/${page.id}`, { replace: true })
          }}
        >
          <FileText className="size-5 text-accent" />
          <span>
            <span className="block font-medium">Yeni sayfa olarak kaydet</span>
            <span className="block text-sm text-muted">Tarif, bağlantı, uzun notlar için</span>
          </span>
        </button>
      </div>
    </div>
  )
}
