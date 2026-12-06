import { useEffect, useState } from 'react'
import { SHARED, WORKSPACES, supabase, type WorkspaceId } from '../../lib/cloud/config'
import { openWorkspace } from '../../lib/cloud/sync'
import { useCloud } from '../../store/cloud'
import { useUI } from '../../store/ui'
import { SettingsRow } from '../common/SettingsRow'

/** What the former shared workspace held; messages and answers stay there on purpose. */
const KINDS = ['task', 'page', 'habit', 'event']
const NAMES: Record<string, string> = { task: 'görev', page: 'sayfa', habit: 'alışkanlık' }

/**
 * The shared workspace is gone, but what was in it is still in the database. This offers, once there
 * is something left, to move it into one person's workspace.
 */
export function LegacySharedRow() {
  const [counts, setCounts] = useState<Record<string, number> | null>(null)
  const [busy, setBusy] = useState(false)
  const current = useCloud((s) => s.workspace)
  const toast = useUI((s) => s.toast)

  useEffect(() => {
    if (!supabase) return
    void supabase
      .from('items')
      .select('kind')
      .eq('workspace', SHARED)
      .in('kind', KINDS)
      .then(({ data }) => {
        const c: Record<string, number> = {}
        for (const r of data ?? []) c[r.kind] = (c[r.kind] ?? 0) + 1
        setCounts(c)
      })
  }, [])

  const visible = counts && (counts.task || counts.page || counts.habit)
  if (!visible || !supabase) return null
  const summary = Object.entries(NAMES)
    .filter(([k]) => counts[k])
    .map(([k, n]) => `${counts[k]} ${n}`)
    .join(', ')

  const move = async (to: WorkspaceId) => {
    if (!supabase) return
    setBusy(true)
    const { error } = await supabase.from('items').update({ workspace: to }).eq('workspace', SHARED).in('kind', KINDS)
    setBusy(false)
    if (error) return toast('Taşınamadı. İnternet bağlantını kontrol et.')
    setCounts({})
    toast(`${WORKSPACES.find((w) => w.id === to)?.title} alanına taşındı`)
    if (current === to) void openWorkspace(to)
  }

  return (
    <SettingsRow
      title="Eski ortak alandakiler"
      description={`Ortak alan kaldırıldı ama içindeki ${summary} silinmedi. İstediğiniz kişinin alanına taşıyabilirsiniz.`}
    >
      <div className="flex flex-wrap gap-2">
        {WORKSPACES.map((w) => (
          <button
            key={w.id}
            disabled={busy}
            onClick={() => void move(w.id)}
            className="rounded-md border border-line px-3 py-2 text-sm hover:bg-sunken disabled:opacity-50"
          >
            {w.name} alanına taşı
          </button>
        ))}
      </div>
    </SettingsRow>
  )
}
