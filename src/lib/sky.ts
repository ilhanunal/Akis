// The shared streak behind the night sky. A day counts when each of you finished at least one task or
// habit in your own workspace. Every shared day lights one star; a full constellation opens the next.
// Everything is worked out from the completion history each time, so nothing here is ever stored.
import { addDays } from 'date-fns'
import { CONSTELLATIONS, type Constellation } from './constellations'
import { dayKey, fromKey } from './dates'

/** The first day that counts. */
export const SKY_START = '2026-12-06'

export type DayState = 'shared' | 'frozen' | 'missed'

export interface SkyState {
  /** Consecutive shared days; a frozen day keeps the streak alive without adding to it. */
  streak: number
  best: number
  /** The constellation being lit now and how many of its stars are lit. */
  current: Constellation
  lit: number
  /** 1 on the first pass through every constellation, 2 on the second… */
  round: number
  completed: { constellation: Constellation; date: string; round: number }[]
  /** One freeze is kept in hand: it saves the first missed day, and comes back with each new constellation. */
  freeze: boolean
  frozenOn: string[]
  /** The last day the streak broke, if it ever did. */
  brokenOn?: string
  /** Whether each person has done their part today, and whether today's star is lit. */
  today: Record<string, boolean>
  litToday: boolean
  /** Each day's outcome since the start, for the calendar strip. */
  days: Record<string, DayState>
}

export function computeSky(active: Record<string, Set<string>>, people: string[], today: string = dayKey()): SkyState {
  const done = (day: string) => people.every((p) => active[p]?.has(day))
  let streak = 0
  let best = 0
  let index = 0
  let lit = 0
  let freeze = true
  let brokenOn: string | undefined
  const frozenOn: string[] = []
  const completed: SkyState['completed'] = []
  const days: SkyState['days'] = {}
  const at = (i: number) => CONSTELLATIONS[i % CONSTELLATIONS.length]

  for (let d = fromKey(SKY_START); dayKey(d) <= today; d = addDays(d, 1)) {
    const day = dayKey(d)
    if (done(day)) {
      days[day] = 'shared'
      streak++
      best = Math.max(best, streak)
      lit++
      if (lit === at(index).stars.length) {
        completed.push({ constellation: at(index), date: day, round: Math.floor(index / CONSTELLATIONS.length) + 1 })
        index++
        lit = 0
        freeze = true
      }
    } else if (day < today) {
      if (freeze) {
        freeze = false
        frozenOn.push(day)
        days[day] = 'frozen'
      } else {
        // The streak breaks: the half-lit constellation goes dark, finished ones stay in the sky.
        days[day] = 'missed'
        brokenOn = day
        streak = 0
        lit = 0
        freeze = true
      }
    }
  }

  const todayParts = Object.fromEntries(people.map((p) => [p, !!active[p]?.has(today)]))
  return {
    streak,
    best,
    current: at(index),
    lit,
    round: Math.floor(index / CONSTELLATIONS.length) + 1,
    completed,
    freeze,
    frozenOn,
    brokenOn,
    today: todayParts,
    litToday: days[today] === 'shared',
    days,
  }
}

/** The day the current constellation would be finished if no day is missed from now on. */
export function finishDate(sky: SkyState, today: string = dayKey()) {
  const left = sky.current.stars.length - sky.lit
  // Today's star, if not lit yet, can still be one of the remaining ones.
  const offset = sky.litToday ? left : left - 1
  return dayKey(addDays(fromKey(today), offset))
}
