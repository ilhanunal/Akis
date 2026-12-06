import { useEffect, useRef, useState } from 'react'
import { Check, Download, Monitor, Upload } from 'lucide-react'
import { useSettings } from '../store/settings'
import { THEMES } from '../lib/theme'
import { useUI } from '../store/ui'
import { resetData } from '../lib/backup'
import { downloadBackup, restoreFromFile } from '../lib/backupWeb'
import { PageHeader } from '../components/common/PageHeader'
import { Modal } from '../components/common/Modal'
import { SettingsRow } from '../components/common/SettingsRow'
import { InstallRow, NotificationsRow } from '../components/cloud/AppSettings'
import { useLocation } from 'react-router-dom'
import { cloudEnabled, WORKSPACES } from '../lib/cloud/config'
import { useCloud } from '../store/cloud'

export function SettingsView() {
  const { name, setName, spellcheck, setSpellcheck } = useSettings()
  const toast = useUI((s) => s.toast)
  const fileRef = useRef<HTMLInputElement>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [error, setError] = useState('')
  const workspaceId = useCloud((s) => s.workspace)
  const workspace = WORKSPACES.find((w) => w.id === workspaceId)
  // In cloud mode backup, restore and reset act on the open workspace only.
  const scope = cloudEnabled && workspace ? workspace.within : 'Bu tarayıcıdaki'
  const { hash } = useLocation()

  // Links such as /ayarlar#bildirimler land on that row.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
  }, [hash])

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Ayarlar" />

      {!cloudEnabled && (
        <SettingsRow title="Adın" description="Bugün ekranındaki selamlamada kullanılır.">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Adın"
            className="w-56 rounded-lg border border-line bg-surface px-3 py-2 outline-none focus:border-accent"
          />
        </SettingsRow>
      )}

      <SettingsRow title="Tema" description="Bu cihazda uygulamanın renkleri.">
        <ThemeButton />
      </SettingsRow>

      <SettingsRow
        title="Yazım denetimi"
        description="Açıkken tarayıcı, yanlış sandığı kelimelerin altını kırmızıyla çizer. Tarayıcın İngilizce sözlük kullanıyorsa doğru Türkçe kelimeler de işaretlenebilir."
      >
        <button
          role="switch"
          aria-checked={spellcheck}
          aria-label="Yazım denetimi"
          onClick={() => setSpellcheck(!spellcheck)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${spellcheck ? 'bg-accent' : 'bg-line'}`}
        >
          <span
            className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-surface shadow-sm transition-transform ${
              spellcheck ? 'translate-x-5' : ''
            }`}
          />
        </button>
      </SettingsRow>

      <InstallRow />
      {cloudEnabled && <NotificationsRow />}

      <SettingsRow
        title="Yedekle"
        description={
          cloudEnabled
            ? `${scope} görevleri, sayfaları ve alışkanlıkları dosyaya indir ya da dosyadan bu alana geri yükle.`
            : 'Verilerin yalnızca bu tarayıcıda durur. Başka cihaza taşımak ya da güvende tutmak için yedek dosyası indir.'
        }
      >
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              downloadBackup()
              toast('Yedek indirildi')
            }}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-ink"
          >
            <Download className="size-4" /> Yedeği indir
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm hover:bg-sunken"
          >
            <Upload className="size-4" /> Yedekten geri yükle
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                await restoreFromFile(file)
                setError('')
                toast('Yedek geri yüklendi')
              } catch (err) {
                setError((err as Error).message)
              }
            }}
          />
        </div>
        {error && (
          <p role="alert" className="w-full text-sm text-danger">
            {error}
          </p>
        )}
      </SettingsRow>

      <SettingsRow
        title="Verileri sıfırla"
        description={
          cloudEnabled
            ? `${scope} tüm görevleri, sayfaları ve alışkanlıkları ikiniz için de siler. Geri alınamaz.`
            : 'Tüm görevleri, sayfaları ve alışkanlıkları bu tarayıcıdan siler. Geri alınamaz.'
        }
      >
        <button
          onClick={() => setConfirmReset(true)}
          className="rounded-lg border border-danger/40 px-3 py-2 text-sm text-danger hover:bg-danger-soft"
        >
          Verileri sıfırla
        </button>
      </SettingsRow>

      {confirmReset && (
        <Modal onClose={() => setConfirmReset(false)} label="Verileri sıfırla" className="max-w-sm p-5">
          <h2 className="font-display text-xl font-semibold">
            {cloudEnabled && workspace ? `${workspace.within} her şey silinsin mi?` : 'Tüm veriler silinsin mi?'}
          </h2>
          <p className="mt-2 text-sm text-muted">
            Görevler, sayfalar, alışkanlıklar ve ilerleme geçmişi silinir. Önce yedek indirmen önerilir.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setConfirmReset(false)} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken">
              Vazgeç
            </button>
            <button
              onClick={() => {
                resetData()
                setConfirmReset(false)
                toast('Veriler sıfırlandı')
              }}
              className="rounded-lg bg-danger px-3 py-2 text-sm font-medium text-white"
            >
              Verileri sil
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** The current theme as a small swatch; the choice itself opens in a window. */
function ThemeButton() {
  const theme = useSettings((s) => s.theme)
  const setTheme = useSettings((s) => s.setTheme)
  const [open, setOpen] = useState(false)
  const current = THEMES.find((t) => t.id === theme)
  const swatch = current?.swatch ?? [THEMES[0].swatch[0], THEMES[3].swatch[0], THEMES[0].swatch[2]]
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2.5 rounded-md border border-line bg-surface py-1.5 pl-1.5 pr-3 text-sm hover:border-faint"
      >
        <span className="flex overflow-hidden rounded border border-line" aria-hidden>
          <span className="size-5" style={{ background: swatch[0] }} />
          <span className="size-5" style={{ background: current ? swatch[2] : swatch[1] }} />
        </span>
        {current?.name ?? 'Cihaza göre'}
        <span className="text-muted">· Değiştir</span>
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)} label="Tema seç" className="max-w-xl">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="font-display text-lg font-medium">Tema</h2>
            <button onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-sm text-muted hover:bg-sunken hover:text-ink">
              Bitti
            </button>
          </div>
          <div className="p-5">
        <div role="radiogroup" aria-label="Tema" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {THEMES.map((t) => {
            const on = theme === t.id
            const [bg, ink, accent] = t.swatch
            return (
              <button
                key={t.id}
                role="radio"
                aria-checked={on}
                onClick={() => {
                    setTheme(t.id)
                  }}
                className={`flex flex-col overflow-hidden rounded-lg border text-left transition-shadow ${on ? 'border-accent ring-2 ring-accent/30' : 'border-line hover:border-faint'}`}
              >
                <div className="relative h-20 shrink-0 px-3 py-2.5" style={{ background: bg, color: ink }} aria-hidden>
                  <p className="font-display text-lg leading-none">Aa</p>
                  <div className="mt-2 h-1 w-3/4 rounded-full" style={{ background: ink, opacity: 0.18 }} />
                  <div className="mt-1.5 h-1 w-1/2 rounded-full" style={{ background: ink, opacity: 0.18 }} />
                  <span className="absolute bottom-2.5 right-3 size-4 rounded-full" style={{ background: accent }} />
                  {on && (
                    <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full" style={{ background: accent, color: bg }}>
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <div className="flex-1 border-t border-line bg-surface px-3 py-2">
                  <p className="text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-muted">{t.note}</p>
                </div>
              </button>
            )
          })}
          <button
            role="radio"
            aria-checked={theme === 'system'}
            onClick={() => setTheme('system')}
            className={`flex flex-col overflow-hidden rounded-lg border text-left ${theme === 'system' ? 'border-accent ring-2 ring-accent/30' : 'border-line hover:border-faint'}`}
          >
            <div className="flex h-20 shrink-0" aria-hidden>
              <div className="flex-1" style={{ background: THEMES[0].swatch[0] }} />
              <div className="grid flex-1 place-items-center" style={{ background: THEMES[3].swatch[0] }}>
                <Monitor className="size-5" style={{ color: THEMES[3].swatch[2] }} />
              </div>
            </div>
            <div className="flex-1 border-t border-line bg-surface px-3 py-2">
              <p className="text-sm font-medium">Cihaza göre</p>
              <p className="text-xs text-muted">Fildişi ya da Gece</p>
            </div>
          </button>
        </div>
            <p className="mt-3 text-xs text-muted">Cihaza göre: gündüz Fildişi, gece Gece teması.</p>
          </div>
        </Modal>
      )}
    </>
  )
}
