import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RotateCcw, Search, Trash2 } from 'lucide-react'
import { descendantIds, pageTitle, usePages, useTrash } from '../../store/pages'
import { useUI } from '../../store/ui'
import { fmt } from '../../lib/dates'
import { Modal } from '../common/Modal'

/** The trash link at the foot of the page list, with its window. */
export function TrashButton() {
  const trash = useTrash()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="mt-2 flex w-full items-center gap-2 rounded-md px-2 py-1 text-sm text-muted hover:bg-sunken hover:text-ink"
      >
        <Trash2 className="size-4" />
        Çöp kutusu
        {trash.length > 0 && <span className="ml-auto text-xs tabular-nums text-faint">{trash.length}</span>}
      </button>
      {open && <TrashWindow onClose={() => setOpen(false)} />}
    </>
  )
}

function TrashWindow({ onClose }: { onClose: () => void }) {
  const trash = useTrash()
  const pages = usePages((s) => s.pages)
  const { restorePage, deletePage, emptyTrash } = usePages.getState()
  const toast = useUI((s) => s.toast)
  const setDrawer = useUI((s) => s.setDrawer)
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState<string | 'all' | null>(null)

  const shown = useMemo(() => {
    const query = q.toLocaleLowerCase('tr').trim()
    return query ? trash.filter((p) => pageTitle(p).toLocaleLowerCase('tr').includes(query)) : trash
  }, [trash, q])

  const subCount = (id: string) => descendantIds(pages, id).length

  return (
    <Modal onClose={onClose} label="Çöp kutusu" className="max-w-lg" align="top">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h2 className="font-display text-lg font-medium">Çöp kutusu</h2>
        {trash.length > 0 &&
          (confirm === 'all' ? (
            <span className="flex items-center gap-2 text-sm">
              Hepsi kalıcı olarak silinsin mi?
              <button
                onClick={() => {
                  emptyTrash()
                  setConfirm(null)
                  toast('Çöp kutusu boşaltıldı')
                }}
                className="rounded-md bg-danger px-2.5 py-1 font-medium text-white"
              >
                Sil
              </button>
              <button onClick={() => setConfirm(null)} className="rounded-md px-2 py-1 text-muted hover:bg-sunken">
                Vazgeç
              </button>
            </span>
          ) : (
            <button onClick={() => setConfirm('all')} className="rounded-md px-2 py-1 text-sm text-danger hover:bg-danger-soft">
              Boşalt
            </button>
          ))}
      </div>
      {trash.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">Çöp kutusu boş. Silinen sayfalar burada durur, geri getirilebilir.</p>
      ) : (
        <>
          {trash.length > 5 && (
            <label className="flex items-center gap-2 border-b border-line px-5 py-2">
              <Search className="size-4 text-faint" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Çöpte ara"
                aria-label="Çöpte ara"
                className="w-full bg-transparent py-1 text-sm outline-none placeholder:text-faint"
              />
            </label>
          )}
          <ul className="max-h-[55vh] overflow-y-auto p-2">
            {shown.map((p) => {
              const subs = subCount(p.id)
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-sunken">
                  <span className="text-lg leading-none">{p.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{pageTitle(p)}</span>
                    <span className="text-xs text-muted">
                      {fmt(p.trashedAt!, 'd MMMM HH:mm')} silindi{subs > 0 ? ` · ${subs} alt sayfa` : ''}
                    </span>
                  </span>
                  {confirm === p.id ? (
                    <>
                      <button
                        onClick={() => {
                          deletePage(p.id)
                          setConfirm(null)
                          toast(`"${pageTitle(p)}" kalıcı olarak silindi`)
                        }}
                        className="rounded-md bg-danger px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Kalıcı sil
                      </button>
                      <button onClick={() => setConfirm(null)} className="rounded-md px-2 py-1 text-xs text-muted hover:bg-line">
                        Vazgeç
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          restorePage(p.id)
                          toast(`"${pageTitle(p)}" geri getirildi`)
                          onClose()
                          setDrawer(false)
                          navigate(`/sayfa/${p.id}`)
                        }}
                        className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-line hover:text-ink"
                      >
                        <RotateCcw className="size-3.5" /> Geri getir
                      </button>
                      <button
                        onClick={() => setConfirm(p.id)}
                        className="rounded-md p-1.5 text-muted hover:bg-danger-soft hover:text-danger"
                        aria-label={`${pageTitle(p)} sayfasını kalıcı olarak sil`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Modal>
  )
}
