import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Ellipsis, Expand, FilePlus, ImagePlus, Loader2, PanelTop, Pencil, Trash2 } from 'lucide-react'
import type { ImageAsset } from '../types'
import { useImages } from '../store/images'
import { pageTitle, useLivePages, usePages } from '../store/pages'
import { useTasks } from '../store/tasks'
import { useUI } from '../store/ui'
import { assetUrl, deleteImage, downloadImage, formatSize, imageRef } from '../lib/images'
import { fmt } from '../lib/dates'
import { PageHeader } from '../components/common/PageHeader'
import { Menu } from '../components/common/Menu'
import { Modal } from '../components/common/Modal'
import { imageFiles, useUploader } from '../components/images/ImagePicker'
import { LibraryImage } from '../components/images/LibraryImage'
import { Lightbox } from '../components/images/Lightbox'

type Action = { kind: 'page' | 'cover' | 'rename' | 'delete'; image: ImageAsset }

/** Where an image is used, so deleting it never surprises anyone. */
function useUsage(image?: ImageAsset) {
  const pages = usePages((s) => s.pages)
  const tasks = useTasks((s) => s.tasks)
  return useMemo(() => {
    if (!image) return 0
    const ref = imageRef(image.id)
    const inPages = pages.filter((p) => p.cover === image.id || JSON.stringify(p.content).includes(ref)).length
    const inTasks = tasks.filter((t) => t.images?.includes(image.id)).length
    return inPages + inTasks
  }, [image, pages, tasks])
}

export function ImagesView() {
  const images = useImages((s) => s.images)
  const sorted = useMemo(() => [...images].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [images])
  const { upload, busy } = useUploader()
  const fileRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [viewing, setViewing] = useState<number | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; image: ImageAsset } | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const toast = useUI((s) => s.toast)

  const add = async (files: FileList | File[]) => {
    const done = await upload(files)
    if (done.length) toast(done.length === 1 ? 'Görsel eklendi' : `${done.length} görsel eklendi`)
  }

  // Ctrl+V anywhere on this screen adds the copied image, unless a text field is taking the paste.
  const addRef = useRef(add)
  addRef.current = add
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t?.closest('input, textarea, [contenteditable="true"]')) return
      const files = imageFiles(e.clipboardData)
      if (!files.length) return
      e.preventDefault()
      void addRef.current(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  return (
    <div
      className="mx-auto max-w-5xl"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setOver(true)
        }
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        void add(imageFiles(e.dataTransfer))
      }}
    >
      <PageHeader
        title="Görseller"
        subtitle="Yüklediğin her görsel burada. Sayfalara, kapaklara ve görevlere buradan da ekleyebilirsin."
        actions={
          <button onClick={() => fileRef.current?.click()} className="flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-ink">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
            {busy ? `${busy} yükleniyor…` : 'Görsel yükle'}
          </button>
        }
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void add(e.target.files)
          e.target.value = ''
        }}
      />

      {over && (
        <div className="mb-4 rounded-lg border border-dashed border-accent bg-accent-soft px-4 py-8 text-center text-sm font-medium text-accent">
          Bırak, yükleyelim
        </div>
      )}

      {sorted.length === 0 ? (
        <button
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-lg border border-dashed border-faint px-4 py-16 text-muted hover:border-accent hover:text-ink"
        >
          <ImagePlus className="size-8 text-accent" />
          <span className="font-display text-xl text-ink">Henüz görsel yok</span>
          <span className="text-sm">Seçmek için tıkla, sürükleyip bırak ya da Ctrl V ile yapıştır.</span>
        </button>
      ) : (
        <ul className="columns-2 gap-3 sm:columns-3 lg:columns-4">
          {sorted.map((img, n) => (
            <li key={img.id} className="group relative mb-3 break-inside-avoid">
              <button onClick={() => setViewing(n)} className="block w-full overflow-hidden rounded-md" aria-label={`${img.name}: büyüt`}>
                <LibraryImage
                  id={img.id}
                  alt={img.name}
                  className="w-full transition-transform duration-300 group-hover:scale-[1.02]"
                  style={{ aspectRatio: `${img.width} / ${img.height}` }}
                />
              </button>
              <div className="mt-1 flex items-center gap-1 px-0.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{img.name}</p>
                  <p className="text-xs text-muted">
                    {fmt(img.createdAt, 'd MMM')} · {img.width}×{img.height} · {formatSize(img.size)}
                  </p>
                </div>
                <button
                  onClick={(e) => setMenu({ x: e.clientX, y: e.clientY, image: img })}
                  className="grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-sunken hover:text-ink"
                  aria-label={`${img.name} için seçenekler`}
                >
                  <Ellipsis className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {menu && (
        <Menu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Büyüt', icon: <Expand />, onSelect: () => setViewing(sorted.indexOf(menu.image)) },
            {
              label: 'İndir',
              icon: <Download />,
              onSelect: () =>
                void assetUrl(menu.image).then((u) => {
                  if (u) void downloadImage(u, menu.image.name)
                }),
            },
            { label: 'Bir sayfaya ekle', icon: <FilePlus />, onSelect: () => setAction({ kind: 'page', image: menu.image }) },
            { label: 'Sayfa kapağı yap', icon: <PanelTop />, onSelect: () => setAction({ kind: 'cover', image: menu.image }) },
            { label: 'Yeniden adlandır', icon: <Pencil />, onSelect: () => setAction({ kind: 'rename', image: menu.image }) },
            { label: 'Sil', icon: <Trash2 />, danger: true, onSelect: () => setAction({ kind: 'delete', image: menu.image }) },
          ]}
        />
      )}

      {action && <ActionDialog action={action} onClose={() => setAction(null)} />}

      {viewing !== null && (
        <Lightbox
          start={viewing}
          onClose={() => setViewing(null)}
          items={sorted.map((img) => ({ name: img.name, src: () => assetUrl(img) }))}
        />
      )}
    </div>
  )
}

function ActionDialog({ action, onClose }: { action: Action; onClose: () => void }) {
  const { image } = action
  const pages = useLivePages()
  const updatePage = usePages((s) => s.updatePage)
  const renameImage = useImages((s) => s.renameImage)
  const toast = useUI((s) => s.toast)
  const navigate = useNavigate()
  const usage = useUsage(action.kind === 'delete' ? image : undefined)
  const [name, setName] = useState(image.name)

  if (action.kind === 'rename')
    return (
      <Modal onClose={onClose} label="Yeniden adlandır" className="max-w-sm p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) renameImage(image.id, name.trim())
            onClose()
          }}
        >
          <label className="label" htmlFor="img-name">
            Görselin adı
          </label>
          <input
            id="img-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-2 w-full rounded-md border border-line bg-bg px-3 py-2 outline-none focus:border-accent"
          />
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-md px-3 py-2 text-sm text-muted hover:bg-sunken">
              Vazgeç
            </button>
            <button className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-ink">Kaydet</button>
          </div>
        </form>
      </Modal>
    )

  if (action.kind === 'delete')
    return (
      <Modal onClose={onClose} label="Görseli sil" className="max-w-sm p-5">
        <h2 className="font-display text-xl">"{image.name}" silinsin mi?</h2>
        <p className="mt-2 text-sm text-muted">
          {usage
            ? `Bu görsel ${usage} yerde kullanılıyor; oralarda da görünmez olur. Geri alınamaz.`
            : 'Görsel kalıcı olarak silinir. Geri alınamaz.'}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-md px-3 py-2 text-sm text-muted hover:bg-sunken">
            Vazgeç
          </button>
          <button
            onClick={() => {
              void deleteImage(image)
              toast('Görsel silindi')
              onClose()
            }}
            className="rounded-md bg-danger px-3 py-2 text-sm font-medium text-white"
          >
            Sil
          </button>
        </div>
      </Modal>
    )

  const cover = action.kind === 'cover'
  return (
    <Modal onClose={onClose} label={cover ? 'Kapak yapılacak sayfa' : 'Görselin ekleneceği sayfa'} className="max-w-md" align="top">
      <h2 className="border-b border-line px-5 py-3 font-display text-xl">{cover ? 'Hangi sayfanın kapağı olsun?' : 'Hangi sayfaya eklensin?'}</h2>
      {pages.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">Henüz sayfa yok. Sol menüden bir sayfa oluşturabilirsin.</p>
      ) : (
        <ul className="max-h-[50vh] overflow-y-auto p-1.5">
          {pages.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => {
                  if (cover) updatePage(p.id, { cover: image.id, coverY: 50 })
                  else
                    updatePage(p.id, {
                      content: [...p.content, { type: 'image', props: { url: imageRef(image.id), name: image.name, caption: '' } }],
                    })
                  toast(cover ? 'Kapak ayarlandı' : 'Görsel sayfanın sonuna eklendi')
                  onClose()
                  navigate(`/sayfa/${p.id}`)
                }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-sunken"
              >
                <span>{p.icon}</span>
                <span className="truncate">{pageTitle(p)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
