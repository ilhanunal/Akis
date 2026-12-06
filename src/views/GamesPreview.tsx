import type { GameResult } from '../types'
import { GameResults } from '../components/games/GameResults'

const r = (i: number, by: string, day: string, word: string, ms: number, rows: string[], won = true): GameResult => ({
  id: `p${i}`,
  game: 'bes-harf',
  word,
  day,
  rows,
  by,
  ms,
  guesses: rows.length,
  won,
  finishedAt: `${day}T20:00:00.000Z`,
})

const SAMPLE: GameResult[] = [
  r(1, 'ilhan', '2026-12-04', 'deniz', 95_000, ['KALEM', 'DERİN', 'DENİZ']),
  r(2, 'sedef', '2026-12-04', 'deniz', 71_000, ['DERİN', 'DENİZ']),
  r(3, 'sedef', '2026-12-05', 'bulut', 160_000, ['KALEM', 'SABUN', 'BURUN', 'BULUT']),
  r(4, 'ilhan', '2026-12-05', 'bulut', 240_000, ['ARABA', 'SOKAK', 'TÜNEL', 'KUZEY', 'BURUN', 'BUKET'], false),
  r(5, 'ilhan', '2026-12-06', 'halka', 52_000, ['KALEM', 'DENİZ', 'HALKA']),
  r(6, 'sedef', '2026-12-06', 'halka', 64_000, ['ARABA', 'BALTA', 'HALAT', 'HALKA']),
]

/** Dev only: the end of the day's game between the two of you, with sample results. */
export function GamesPreview() {
  const me = { id: 'ilhan', name: 'İlhan' }
  const other = { id: 'sedef', name: 'Sedef' }
  return (
    <div className="mx-auto grid max-w-3xl gap-8 md:grid-cols-2">
      <GameResults day="2026-12-06" word="halka" won mine={SAMPLE[4]} me={me} other={other} results={SAMPLE} />
      <GameResults day="2026-12-06" word="halka" won mine={SAMPLE[4]} me={me} other={other} results={SAMPLE.slice(0, 5)} />
    </div>
  )
}
