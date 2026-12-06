import { useMemo, useState } from 'react'
import { Sparkles, Trash2 } from 'lucide-react'
import type { SpecialDay } from '../../types'
import { useSpecialDays, useTodaySpecial } from '../../store/global'
import { useCloud } from '../../store/cloud'
import { removeRow, saveRow } from '../../lib/cloud/global'
import { SHARED } from '../../lib/cloud/config'
import { dayKey, fmt } from '../../lib/dates'
import { uid } from '../../lib/id'
import { daysUntil, nextOccurrence, specialLabel } from '../../lib/specialDays'

/** Settings → Özel günler: add, see and remove the days the sky celebrates. */
export function SpecialDaysPanel() {
  const days = useSpecialDays()
  const me = useCloud((s) => s.person)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [yearly, setYearly] = useState(true)
  const today = dayKey()

  const sorted = useMemo(
    () =>
      days
        .map((d) => ({ d, next: nextOccurrence(d, today) }))
        .sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999') || a.d.title.localeCompare(b.d.title, 'tr')),
    [days, today],
  )

  const add = () => {
    if (!title.trim() || !date || !me) return
    const day: SpecialDay = { id: uid(), title: title.trim(), date, yearly, by: me, createdAt: new Date().toISOString() }
    void saveRow(SHARED, 'special', day)
    setTitle('')
    setDate('')
  }

  const input = 'rounded-md border border-line bg-bg px-2.5 py-2 text-sm outline-none focus:border-accent'

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        Yıldönümü, doğum günü ya da ikiniz için önemli bir gün. O gün Yıldızlar'da gökyüzüne altın bir yıldız doğar ve meteor yağmuru
        sıklaşır. İkiniz de görür ve düzenleyebilirsiniz.
      </p>

      <div className="rounded-lg border border-line bg-surface p-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder="Örneğin: Tanıştığımız gün"
            aria-label="Özel günün adı"
            className={input}
          />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Tarih" className={input} />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={yearly} onChange={(e) => setYearly(e.target.checked)} className="size-4 accent-[var(--accent)]" />
            Her yıl tekrarlanır
          </label>
          <button
            onClick={add}
            disabled={!title.trim() || !date}
            className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-ink disabled:opacity-50"
          >
            Ekle
          </button>
        </div>
      </div>

      {sorted.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {sorted.map(({ d, next }) => {
            const left = next ? daysUntil(next, today) : null
            return (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{d.title}</p>
                  <p className="text-sm text-muted">
                    {fmt(d.date, d.yearly ? 'd MMMM' : 'd MMMM yyyy')}
                    {d.yearly && ` · her yıl (ilki ${fmt(d.date, 'yyyy')})`}
                  </p>
                </div>
                <span className={`shrink-0 text-sm ${left === 0 ? 'font-medium text-accent' : 'text-muted'}`}>
                  {left === null ? 'Geçti' : left === 0 ? 'Bugün' : `${left} gün kaldı`}
                </span>
                <button
                  onClick={() => void removeRow(d.id)}
                  aria-label={`${d.title} gününü sil`}
                  className="shrink-0 rounded-md p-1.5 text-muted hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** A gold line for today's special day, on the Today and Stars screens. */
export function SpecialBanner({ className = '' }: { className?: string }) {
  const special = useTodaySpecial()
  if (!special) return null
  return (
    <p className={`flex items-center gap-2 rounded-lg border border-[#E9D29C]/50 bg-[#171A2B] px-3.5 py-2.5 text-sm text-[#F3E3B8] ${className}`}>
      <Sparkles className="size-4 shrink-0" />
      <span>
        Bugün özel bir gün: <strong className="font-semibold">{specialLabel(special)}</strong>
      </span>
    </p>
  )
}
