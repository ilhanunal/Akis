// Tasks that come back: when one is finished, a fresh copy appears with the next date.
import { addDays, addMonths, getISODay } from 'date-fns'
import type { Repeat, Task } from '../types'
import { dayKey, fromKey, todayKey } from './dates'

export const REPEAT_LABEL: Record<Repeat, string> = {
  daily: 'Her gün',
  weekdays: 'Hafta içi her gün',
  weekly: 'Her hafta',
  monthly: 'Her ay',
}

export const REPEATS = Object.keys(REPEAT_LABEL) as Repeat[]

function step(repeat: Repeat, d: Date) {
  if (repeat === 'daily') return addDays(d, 1)
  if (repeat === 'weekly') return addDays(d, 7)
  if (repeat === 'monthly') return addMonths(d, 1)
  let next = addDays(d, 1)
  while (getISODay(next) > 5) next = addDays(next, 1)
  return next
}

/** The next date after the task's own date that is also after today, so a late finish doesn't leave the copy overdue. */
export function nextDue(repeat: Repeat, from: string | undefined, today = todayKey()) {
  let d = fromKey(from ?? today)
  do d = step(repeat, d)
  while (dayKey(d) <= today)
  return dayKey(d)
}

/** The copy that replaces a finished repeating task. */
export function nextCopy(task: Task, id: string, order: number): Task {
  return {
    ...task,
    id,
    status: 'todo',
    order,
    dueDate: nextDue(task.repeat!, task.dueDate),
    completedAt: undefined,
    nextId: undefined,
    createdAt: new Date().toISOString(),
    subtasks: task.subtasks.map((s, i) => ({ ...s, id: `${id}-${i}`, done: false })),
  }
}
