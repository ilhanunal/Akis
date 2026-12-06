import type { GameResult } from '../types'
import { GameResults } from '../components/games/GameResults'

const at = (i: number) => new Date(Date.now() - (20 - i) * 3600_000).toISOString()
const r = (i: number, by: string, word: string, ms: number, guesses: number, won = true): GameResult => ({
  id: `p${i}`,
  game: 'bes-harf',
  word,
  by,
  ms,
  guesses,
  won,
  finishedAt: at(i),
})

const SAMPLE: GameResult[] = [
  r(1, 'ilhan', 'deniz', 95_000, 4),
  r(2, 'sedef', 'deniz', 71_000, 3),
  r(3, 'sedef', 'kalem', 130_000, 5),
  r(4, 'ilhan', 'kalem', 88_000, 4),
  r(5, 'ilhan', 'bulut', 240_000, 6, false),
  r(6, 'sedef', 'bulut', 160_000, 6),
  r(7, 'ilhan', 'halka', 52_000, 3),
  r(8, 'sedef', 'halka', 64_000, 4),
]

/** Dev only: the end of a game between the two of you, with sample results. */
export function GamesPreview() {
  const me = { id: 'ilhan', name: 'İlhan' }
  const other = { id: 'sedef', name: 'Sedef' }
  return (
    <div className="mx-auto grid max-w-3xl gap-8 md:grid-cols-2">
      <GameResults word="halka" won mine={SAMPLE[6]} me={me} other={other} results={SAMPLE} />
      <GameResults word="halka" won mine={SAMPLE[6]} me={me} other={other} results={SAMPLE.filter((x) => x.id !== 'p8')} />
    </div>
  )
}
