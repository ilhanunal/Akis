import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArchiveRestore,
  Bell,
  CalendarHeart,
  Check,
  ChevronLeft,
  ChevronRight,
  Dices,
  Download,
  Monitor,
  Palette,
  SpellCheck,
  Smartphone,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useSettings } from '../store/settings'
import { THEMES } from '../lib/theme'
import { useUI } from '../store/ui'
import { resetData } from '../lib/backup'
import { downloadBackup, restoreFromFile } from '../lib/backupWeb'
import { PageHeader } from '../components/common/PageHeader'
import { Modal } from '../components/common/Modal'
import { InstallPanel, installSummary, NotificationsPanel, Switch } from '../components/cloud/AppSettings'
import { cloudEnabled, WORKSPACES } from '../lib/cloud/config'
import { pushSupported } from '../lib/cloud/push'
import { useCloud } from '../store/cloud'
import { useSpecialDays } from '../store/global'
import { SpecialDaysPanel } from '../components/stars/SpecialDays'
import { TavlaThemePicker } from '../components/games/tavla/TavlaThemePicker'
import { tavlaTheme } from '../lib/games/tavlaThemes'

// Settings is a short list of groups; anything with more than one control opens as its own page,
// like a folder, so the list itself stays calm.
const SECTIONS = {
  tema: 'Tema',
  tavla: 'Tavla masası',
  uygulama: 'Telefona yükle',
  bildirimler: 'Bildirimler',
  ozel: 'Özel günler',
  yedek: 'Yedekle ve geri yükle',
} as const
type Section = keyof typeof SECTIONS

export function SettingsView() {
  const { section } = useParams()
  const { hash } = useLocation()

  // Older links such as /ayarlar#bildirimler open that page.
  if (!section && hash && hash.slice(1) in SECTIONS) return <Navigate to={`/ayarlar/${hash.slice(1)}`} replace />
  if (section && !(section in SECTIONS)) return <Navigate to="/ayarlar" replace />
  if ((section === 'bildirimler' || section === 'ozel') && !cloudEnabled) return <Navigate to="/ayarlar" replace />

  return section ? <SectionPage section={section as Section} /> : <SettingsHome />
}

function SettingsHome() {
  const { name, setName, spellcheck, setSpellcheck, theme } = useSettings()
  const [confirmReset, setConfirmReset] = useState(false)
  const current = THEMES.find((t) => t.id === theme)
  const notifications = useNotificationSummary()
  const specialCount = useSpecialDays().length
  const tavla = tavlaTheme(useSettings((s) => s.tavlaTheme))

  return (
    <div className="mx-auto max-w-2xl space-y-7">
      <PageHeader title="Ayarlar" />

      {!cloudEnabled && (
        <Group title="Profil">
          <Row icon={<UserRound />} title="Adın" hint="Bugün ekranındaki selamlamada">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Adın"
              aria-label="Adın"
              className="w-40 rounded-md border border-line bg-bg px-2.5 py-1.5 text-sm outline-none focus:border-accent"
            />
          </Row>
        </Group>
      )}

      <Group title="Görünüm">
        <FolderRow to="tema" icon={<Palette />} title="Tema" value={current?.name ?? 'Cihaza göre'}>
          <ThemeSwatch id={theme} />
        </FolderRow>
        <FolderRow to="tavla" icon={<Dices />} title="Tavla masası" value={tavla.name}>
          <span className="flex shrink-0 overflow-hidden rounded border border-line" aria-hidden>
            <span className="size-4" style={{ background: tavla.field }} />
            <span className="size-4" style={{ background: tavla.light.base }} />
            <span className="size-4" style={{ background: tavla.dark.base }} />
          </span>
        </FolderRow>
        <button
          role="switch"
          aria-checked={spellcheck}
          onClick={() => setSpellcheck(!spellcheck)}
          className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-sunken/60"
        >
          <RowIcon>
            <SpellCheck />
          </RowIcon>
          <span className="min-w-0 flex-1">
            <span className="block">Yazım denetimi</span>
            <span className="block text-xs text-muted">Yanlış sanılan kelimelerin altı çizilir</span>
          </span>
          <Switch on={spellcheck} />
        </button>
      </Group>

      {cloudEnabled && (
        <Group title="Birlikte">
          <FolderRow to="ozel" icon={<CalendarHeart />} title="Özel günler" value={specialCount ? String(specialCount) : ''} />
        </Group>
      )}

      <Group title="Uygulama">
        <FolderRow to="uygulama" icon={<Smartphone />} title="Telefona yükle" value={installSummary()} />
        {cloudEnabled && <FolderRow to="bildirimler" icon={<Bell />} title="Bildirimler" value={notifications} />}
      </Group>

      <Group title="Veriler">
        <FolderRow to="yedek" icon={<ArchiveRestore />} title="Yedekle ve geri yükle" />
        <button onClick={() => setConfirmReset(true)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-danger hover:bg-danger-soft/60">
          <RowIcon danger>
            <Trash2 />
          </RowIcon>
          <span className="flex-1">Verileri sıfırla</span>
        </button>
      </Group>

      {confirmReset && <ResetDialog onClose={() => setConfirmReset(false)} />}
    </div>
  )
}

/** One folder of settings, with a way back to the list. */
function SectionPage({ section }: { section: Section }) {
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-2xl">
      <button
        onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/ayarlar'))}
        className="-ml-2 mb-2 flex items-center gap-0.5 rounded-md px-2 py-1 text-sm text-muted hover:bg-sunken hover:text-ink"
      >
        <ChevronLeft className="size-4" /> Ayarlar
      </button>
      <PageHeader title={SECTIONS[section]} />
      {section === 'tema' && <ThemePicker />}
      {section === 'tavla' && <TavlaThemePicker />}
      {section === 'uygulama' && (
        <Card>
          <InstallPanel />
        </Card>
      )}
      {section === 'bildirimler' && (
        <Card>
          <NotificationsPanel />
        </Card>
      )}
      {section === 'ozel' && <SpecialDaysPanel />}
      {section === 'yedek' && <BackupPanel />}
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="label mb-2 px-1">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{children}</div>
    </section>
  )
}

function Card({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-line bg-surface p-5">{children}</div>
}

function RowIcon({ children, danger = false }: { children: ReactNode; danger?: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid size-8 shrink-0 place-items-center rounded-md [&>svg]:size-[18px] ${danger ? 'bg-danger-soft text-danger' : 'bg-sunken text-muted'}`}
    >
      {children}
    </span>
  )
}

function Row({ icon, title, hint, children }: { icon: ReactNode; title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <RowIcon>{icon}</RowIcon>
      <span className="min-w-0 flex-1">
        <span className="block">{title}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      {children}
    </div>
  )
}

/** A row that opens a folder of settings. */
function FolderRow({ to, icon, title, value, children }: { to: Section; icon: ReactNode; title: string; value?: string; children?: ReactNode }) {
  return (
    <Link to={`/ayarlar/${to}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sunken/60">
      <RowIcon>{icon}</RowIcon>
      <span className="min-w-0 flex-1 truncate">{title}</span>
      {children}
      {value && <span className="shrink-0 text-sm text-muted">{value}</span>}
      <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />
    </Link>
  )
}

/** "Açık" or "Kapalı" for this device's notifications, once the service worker answers. */
function useNotificationSummary() {
  const [value, setValue] = useState('')
  useEffect(() => {
    if (!cloudEnabled || !pushSupported()) return
    if (Notification.permission === 'denied') return setValue('İzin kapalı')
    let alive = true
    navigator.serviceWorker.getRegistration().then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription()
      if (alive) setValue(sub ? 'Açık' : 'Kapalı')
    })
    return () => {
      alive = false
    }
  }, [])
  return value
}

function ThemeSwatch({ id }: { id: string }) {
  const t = THEMES.find((x) => x.id === id)
  const [a, b] = t ? [t.swatch[0], t.swatch[2]] : [THEMES[0].swatch[0], THEMES[3].swatch[0]]
  return (
    <span className="flex shrink-0 overflow-hidden rounded border border-line" aria-hidden>
      <span className="size-4" style={{ background: a }} />
      <span className="size-4" style={{ background: b }} />
    </span>
  )
}

function ThemePicker() {
  const theme = useSettings((s) => s.theme)
  const setTheme = useSettings((s) => s.setTheme)
  return (
    <>
      <div role="radiogroup" aria-label="Tema" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {THEMES.map((t) => {
          const on = theme === t.id
          const [bg, ink, accent] = t.swatch
          return (
            <button
              key={t.id}
              role="radio"
              aria-checked={on}
              onClick={() => setTheme(t.id)}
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
      <p className="mt-3 text-sm text-muted">Tema yalnızca bu cihazda geçerli. Cihaza göre: gündüz Fildişi, gece Gece teması.</p>
    </>
  )
}

function BackupPanel() {
  const toast = useUI((s) => s.toast)
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const workspaceId = useCloud((s) => s.workspace)
  const workspace = WORKSPACES.find((w) => w.id === workspaceId)
  // In cloud mode backup and restore act on the open workspace only.
  const scope = cloudEnabled && workspace ? workspace.within : 'Bu tarayıcıdaki'
  return (
    <Card>
      <p className="text-sm text-muted">
        {cloudEnabled
          ? `${scope} görevleri, sayfaları ve alışkanlıkları bir dosyaya indir ya da dosyadan bu alana geri yükle.`
          : 'Verilerin yalnızca bu tarayıcıda durur. Başka cihaza taşımak ya da güvende tutmak için yedek dosyası indir.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          onClick={() => {
            downloadBackup()
            toast('Yedek indirildi')
          }}
          className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-ink"
        >
          <Download className="size-4" /> Yedeği indir
        </button>
        <button onClick={() => fileRef.current?.click()} className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm hover:bg-sunken">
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
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  )
}

function ResetDialog({ onClose }: { onClose: () => void }) {
  const toast = useUI((s) => s.toast)
  const workspaceId = useCloud((s) => s.workspace)
  const workspace = WORKSPACES.find((w) => w.id === workspaceId)
  return (
    <Modal onClose={onClose} label="Verileri sıfırla" className="max-w-sm p-5">
      <h2 className="font-display text-xl font-semibold">
        {cloudEnabled && workspace ? `${workspace.within} her şey silinsin mi?` : 'Tüm veriler silinsin mi?'}
      </h2>
      <p className="mt-2 text-sm text-muted">
        Görevler, sayfalar, alışkanlıklar ve ilerleme geçmişi {cloudEnabled ? 'ikiniz için de ' : ''}silinir ve geri alınamaz. Önce yedek
        indirmen önerilir.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-sunken">
          Vazgeç
        </button>
        <button
          onClick={() => {
            resetData()
            onClose()
            toast('Veriler sıfırlandı')
          }}
          className="rounded-lg bg-danger px-3 py-2 text-sm font-medium text-white"
        >
          Verileri sil
        </button>
      </div>
    </Modal>
  )
}
