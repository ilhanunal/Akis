// "Beş Harf": one five-letter word a day, the same for both of you, found in six guesses at most. After each guess every letter is marked: in the
// right place, in the word but elsewhere, or not in the word.
import { ALLOWED, ANSWERS } from './words'

export const LENGTH = 5
export const TRIES = 6

export type Mark = 'hit' | 'near' | 'miss'

/** Upper case with Turkish rules: i → İ, ı → I. */
export const upper = (s: string) => s.toLocaleUpperCase('tr-TR')
export const lower = (s: string) => s.toLocaleLowerCase('tr-TR')

/** The letters of the Turkish alphabet, upper case, as the keyboard shows them. */
export const KEY_ROWS = [
  ['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
  ['Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç'],
]
export const LETTERS = new Set(KEY_ROWS.flat())

export const isWord = (guess: string) => ALLOWED.has(lower(guess))

/**
 * Marks each letter of `guess` against `word` (both upper case). A letter that appears more often in
 * the guess than in the word is marked only as many times as the word has it, hits first.
 */
export function mark(guess: string, word: string): Mark[] {
  const g = [...guess]
  const w = [...word]
  const out: Mark[] = g.map((c, i) => (c === w[i] ? 'hit' : 'miss'))
  const left = new Map<string, number>()
  w.forEach((c, i) => {
    if (out[i] !== 'hit') left.set(c, (left.get(c) ?? 0) + 1)
  })
  g.forEach((c, i) => {
    if (out[i] === 'hit') return
    const n = left.get(c) ?? 0
    if (n > 0) {
      out[i] = 'near'
      left.set(c, n - 1)
    }
  })
  return out
}

/** The best thing known about each letter so far, for colouring the keyboard. */
export function keyMarks(guesses: string[], word: string) {
  const rank = { miss: 0, near: 1, hit: 2 }
  const best = new Map<string, Mark>()
  for (const g of guesses)
    mark(g, word).forEach((m, i) => {
      const c = [...g][i]
      const old = best.get(c)
      if (!old || rank[m] > rank[old]) best.set(c, m)
    })
  return best
}

/**
 * The answers in a fixed shuffled order, the same on every device, so each day has one word for both
 * of you and no word comes back until all of them have had their day. Changing ANSWERS reshuffles the
 * order, today's word included: do it, if ever, knowing that.
 */
const ORDER = (() => {
  const a = [...ANSWERS]
  let seed = 0x5eed1e
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
})()

/** The word of the day `day` ("2026-12-07"), lower case. */
export function wordOfDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  const n = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
  return ORDER[((n % ORDER.length) + ORDER.length) % ORDER.length]
}

/** "48 sn", "1:42", "12:05". */
export function duration(ms: number) {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} sn`
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
