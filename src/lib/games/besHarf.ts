// "Beş Harf": find a five-letter word in six guesses. After each guess every letter is marked: in the
// right place, in the word but elsewhere, or not in the word.
import type { GameResult } from '../../types'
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
 * The next word for `me`. Words the other person has already played come first, oldest first, so you
 * both get the same words and your times can be set side by side; otherwise a random word neither has
 * played (or, once all are played, any word `me` hasn't).
 */
export function nextWord(results: GameResult[], me: string, other?: string) {
  const mine = new Set(results.filter((r) => r.by === me).map((r) => r.word))
  const theirs = other ? results.filter((r) => r.by === other).map((r) => r.word) : []
  const waiting = theirs.find((w) => !mine.has(w) && ANSWERS.includes(w))
  if (waiting) return waiting
  const played = new Set(results.map((r) => r.word))
  let pool = ANSWERS.filter((w) => !played.has(w))
  if (!pool.length) pool = ANSWERS.filter((w) => !mine.has(w))
  if (!pool.length) pool = ANSWERS
  return pool[Math.floor(Math.random() * pool.length)]
}

/** "48 sn", "1:42", "12:05". */
export function duration(ms: number) {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} sn`
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
