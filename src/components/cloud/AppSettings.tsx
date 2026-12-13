import { useEffect, useState } from 'react'
import { BellRing, Download, Share, SquarePlus } from 'lucide-react'
import { isIOS, isStandalone, promptInstall, useCanPromptInstall } from '../../lib/pwa'
import {
  DEFAULT_PREFS,
  disablePush,
  enablePush,
  loadDevice,
  notify,
  pushSupported,
  updatePrefs,
  type PushPrefs,
} from '../../lib/cloud/push'
import type { PushDevice } from '../../lib/cloud/people'
import { useUI } from '../../store/ui'

const btn = 'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50'

/** How to put Akış on the home screen, for whichever phone or browser this is. */
export function InstallPanel() {
  const canPrompt = useCanPromptInstall()
  const toast = useUI((s) => s.toast)
  if (isStandalone()) return <p className="text-sm text-muted">Akış şu an uygulama olarak açık; ayrıca bir şey yapman gerekmiyor.</p>

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted">
        {isIOS() ? (
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              Bu sayfayı <strong>Safari</strong>'de aç.
            </li>
            <li>
              Alttaki <Share className="inline size-4 align-text-bottom" aria-label="Paylaş" /> Paylaş düğmesine dokun.
            </li>
            <li>
              <SquarePlus className="inline size-4 align-text-bottom" aria-hidden /> <strong>Ana Ekrana Ekle</strong>'yi seç, sonra Ekle'ye dokun.
            </li>
            <li>Akış'ı ana ekrandaki ikondan aç; bildirimler ancak böyle açıldığında çalışır.</li>
          </ol>
        ) : canPrompt ? (
          'Akış ana ekranında bir uygulama gibi durur ve tam ekran açılır.'
        ) : (
          <>
            Tarayıcının menüsünden (<strong>⋮</strong>) <strong>Uygulamayı yükle</strong> ya da <strong>Ana ekrana ekle</strong>'yi seç.
            Telefonda Chrome önerilir.
          </>
        )}
      </div>
      {canPrompt && (
        <button
          onClick={async () => {
            if (await promptInstall()) toast('Akış ana ekrana eklendi')
          }}
          className={`${btn} w-fit bg-accent text-accent-ink`}
        >
          <Download className="size-4" /> Ana ekrana ekle
        </button>
      )}
    </div>
  )
}

/** One word for the settings list: is Akış already on the home screen? */
export const installSummary = () => (isStandalone() ? 'Yüklü' : '')

const PREF_LABELS: [keyof PushPrefs, string][] = [
  ['notes', 'Yeni mesaj gelince'],
  ['evening', 'Akşam 21:00 hatırlatması'],
  ['nudges', 'Dürtülünce'],
  ['games', 'Tavla daveti ve sıra sende'],
]

/** Push notifications for this device: switch on or off, and which kinds. */
export function NotificationsPanel() {
  const toast = useUI((s) => s.toast)
  const [device, setDevice] = useState<PushDevice | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const supported = pushSupported()
  const iosBrowser = isIOS() && !isStandalone()
  const denied = supported && Notification.permission === 'denied'

  useEffect(() => {
    if (!supported) return setLoading(false)
    loadDevice()
      .then(setDevice)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [supported])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError((err as Error).message || 'Bir şey ters gitti.')
    } finally {
      setBusy(false)
    }
  }

  let description: React.ReactNode = "Mesaj gelince, dürtüldüğünde ve akşam 21:00'de (yapılmamış alışkanlık varsa) bu cihaza bildirim gelir."
  if (iosBrowser) description = "iPhone'da bildirimler için önce Akış'ı ana ekrana ekleyip oradan açman gerekiyor (Ayarlar → Telefona yükle)."
  else if (!supported) description = 'Bu tarayıcı bildirimleri desteklemiyor.'
  else if (denied)
    description = 'Bu cihazda Akış için bildirim izni kapalı. Telefonun ayarlarından ya da tarayıcının site ayarlarından açabilirsin.'

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{description}</p>
      {supported && !iosBrowser && !denied && !loading && (
        <div className="flex flex-col gap-4">
          <button
            role="switch"
            aria-checked={!!device}
            aria-label="Bu cihazda bildirimler"
            disabled={busy}
            onClick={() =>
              run(async () => {
                if (device) {
                  await disablePush(device)
                  setDevice(null)
                  toast('Bildirimler kapatıldı')
                } else {
                  setDevice(await enablePush(DEFAULT_PREFS))
                  toast('Bildirimler açıldı')
                }
              })
            }
            className="flex items-center justify-between gap-4 rounded-lg border border-line px-4 py-3 text-left"
          >
            <span className="font-medium">Bu cihazda bildirimler</span>
            <Switch on={!!device} />
          </button>
          {device && (
            <>
              <ul className="space-y-1.5 text-sm">
                {PREF_LABELS.map(([key, label]) => (
                  <li key={key}>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={device.prefs[key] !== false}
                        disabled={busy}
                        onChange={(e) =>
                          run(async () => setDevice(await updatePrefs(device, { ...device.prefs, [key]: e.target.checked })))
                        }
                        className="size-4 accent-[var(--accent)]"
                      />
                      {label}
                    </label>
                  </li>
                ))}
              </ul>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const res = await notify({ type: 'test' })
                    if (!res) throw new Error('Deneme bildirimi gönderilemedi.')
                    toast('Deneme bildirimi gönderildi')
                  })
                }
                className={`${btn} self-start border border-line hover:bg-sunken`}
              >
                <BellRing className="size-4" /> Deneme bildirimi gönder
              </button>
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** The look of an on/off switch; the button around it does the work. */
export function Switch({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-line'}`}>
      <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-surface shadow-sm transition-transform ${on ? 'translate-x-5' : ''}`} />
    </span>
  )
}


