// Special days (anniversaries, birthdays, one-off dates) and when they next come round.
import { differenceInCalendarDays } from 'date-fns'
import type { SpecialDay } from '../types'
import { fromKey } from './dates'

export interface TodaySpecial {
  day: SpecialDay
  /** For a yearly day, how many years it has been; 0 on the very first one. */
  years: number
}

const md = (key: string) => key.slice(5)

/** Whether `day` falls on `today` (a yearly one on the same month and day, from its first year on). */
export function fallsOn(day: SpecialDay, today: string) {
  if (!day.yearly) return day.date === today
  // 29 February is kept on 28 February in other years.
  const target = md(day.date) === '02-29' && !isLeap(Number(today.slice(0, 4))) ? '02-28' : md(day.date)
  return md(today) === target && today >= day.date
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

export function specialToday(days: SpecialDay[], today: string): TodaySpecial | null {
  const day = days.find((d) => fallsOn(d, today))
  if (!day) return null
  return { day, years: day.yearly ? Number(today.slice(0, 4)) - Number(day.date.slice(0, 4)) : 0 }
}

/** The next date (today included) the day falls on, or null for a one-off day that has passed. */
export function nextOccurrence(day: SpecialDay, today: string) {
  if (!day.yearly) return day.date >= today ? day.date : null
  const y = Number(today.slice(0, 4))
  for (const year of [y, y + 1]) {
    const key = `${year}${day.date.slice(4)}`
    const candidate = md(day.date) === '02-29' && !isLeap(year) ? `${year}-02-28` : key
    if (candidate >= today && candidate >= day.date) return candidate
  }
  return null
}

export const daysUntil = (key: string, today: string) => differenceInCalendarDays(fromKey(key), fromKey(today))

/** "Yıldönümümüz · 3. yıl" */
export const specialLabel = ({ day, years }: TodaySpecial) => (years > 0 ? `${day.title} · ${years}. yıl` : day.title)
