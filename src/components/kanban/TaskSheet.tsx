import { addDays } from 'date-fns'
import { Check, PanelTopOpen } from 'lucide-react'
import { STATUSES, STATUS_LABEL, type Task } from '../../types'
import { useTasks } from '../../store/tasks'
import { useUI } from '../../store/ui'
import { dayKey, dueLabel, todayKey } from '../../lib/dates'
import { haptic } from '../../lib/haptics'
import { Modal } from '../common/Modal'
import { STATUS_DOT } from './Column'

/**
 * What a long press on a card opens on a phone: move it to another column or another day without
 * dragging across a screen that only shows one column.
 */
export function TaskSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const setStatus = useTasks((s) => s.setStatus)
  const updateTask = useTasks((s) => s.updateTask)
  const openTask = useUI((s) => s.openTask)
  const toast = useUI((s) => s.toast)
  const dates = [
    { label: 'Bugün', value: todayKey() },
    { label: 'Yarın', value: dayKey(addDays(new Date(), 1)) },
    { label: 'Gelecek hafta', value: dayKey(addDays(new Date(), 7)) },
  ]
  const chip = 'rounded-full border px-3 py-1.5 text-sm'

  return (
    <Modal onClose={onClose} label={`${task.title}: taşı`} align="bottom" className="max-w-md rounded-b-none px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:rounded-b-xl">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line md:hidden" aria-hidden />
      <p className="truncate font-display text-lg font-medium">{task.title}</p>

      <p className="label mb-1.5 mt-4">Taşı</p>
      <div className="grid gap-1.5">
        {STATUSES.map((s) => {
          const here = task.status === s
          return (
            <button
              key={s}
              disabled={here}
              onClick={() => {
                setStatus(task.id, s)
                if (s === 'done') toast('Tamamlandı. Akış ilerliyor.')
                else haptic()
                onClose()
              }}
              className={`flex items-center gap-3 rounded-lg border px-3 py-3 text-left ${here ? 'border-accent bg-accent-soft' : 'border-line hover:bg-sunken'}`}
            >
              <span className={`size-2.5 rounded-full ${STATUS_DOT[s]}`} />
              <span className="flex-1">{STATUS_LABEL[s]}</span>
              {here && <Check className="size-4 text-accent" aria-label="Şu an burada" />}
            </button>
          )
        })}
      </div>

      <p className="label mb-1.5 mt-4">Tarih{task.dueDate ? ` · ${dueLabel(task.dueDate)}` : ''}</p>
      <div className="flex flex-wrap gap-1.5">
        {dates.map((d) => (
          <button
            key={d.label}
            onClick={() => {
              updateTask(task.id, { dueDate: d.value })
              haptic()
              onClose()
            }}
            className={`${chip} ${task.dueDate === d.value ? 'border-accent bg-accent-soft text-accent' : 'border-line'}`}
          >
            {d.label}
          </button>
        ))}
        <label className={`${chip} relative border-line`}>
          Başka gün…
          <input
            type="date"
            value={task.dueDate ?? ''}
            onChange={(e) => {
              updateTask(task.id, { dueDate: e.target.value || undefined })
              onClose()
            }}
            className="absolute inset-0 opacity-0"
            aria-label="Tarih seç"
          />
        </label>
        {task.dueDate && (
          <button
            onClick={() => {
              updateTask(task.id, { dueDate: undefined })
              onClose()
            }}
            className={`${chip} border-line text-muted`}
          >
            Tarihsiz
          </button>
        )}
      </div>

      <button
        onClick={() => {
          onClose()
          openTask(task.id)
        }}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-sunken py-3 text-sm font-medium"
      >
        <PanelTopOpen className="size-4" /> Ayrıntıları aç
      </button>
    </Modal>
  )
}
