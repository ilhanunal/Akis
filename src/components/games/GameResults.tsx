import { Trophy } from 'lucide-react'
import type { GameResult } from '../../types'
import { duration, mark, upper, type Mark } from '../../lib/games/besHarf'
import { fmt } from '../../lib/dates'

export interface Player {
  id: string
  name: string
}

interface Stats {
  played: number
  found: number
  best?: number
  average?: number
}

/** Only the word-a-day games count; earlier practice games are left out. */
const daily = (results: GameResult[]) => results.filter((r) => r.day)

function stats(results: GameResult[], id: string): Stats {
  const mine = results.filter((r) => r.by === id)
  const wins = mine.filter((r) => r.won).map((r) => r.ms)
  return {
    played: mine.length,
    found: wins.length,
    best: wins.length ? Math.min(...wins) : undefined,
    average: wins.length ? wins.reduce((a, b) => a + b, 0) / wins.length : undefined,
  }
}

/** Who did better on one word: finding it beats not finding it, then the faster time wins. */
function better(a: GameResult, b: GameResult) {
  if (a.won !== b.won) return a.won ? a : b
  if (!a.won) return null
  return a.ms === b.ms ? null : a.ms < b.ms ? a : b
}

const swatch: Record<Mark, string> = { hit: 'bh-hit', near: 'bh-near', miss: 'bh-miss' }

/** The colours of someone's guesses, without the letters: how the game went, giving nothing away. */
function Pattern({ result }: { result: GameResult }) {
  if (!result.rows?.length) return null
  const word = upper(result.word)
  return (
    <div className="grid gap-0.5" aria-label={`${result.guesses} tahmin`}>
      {result.rows.map((row, i) => (
        <div key={i} className="flex gap-0.5">
          {mark(row, word).map((m, j) => (
            <span key={j} className={`${swatch[m]} size-2.5 rounded-[2px]`} />
          ))}
        </div>
      ))}
    </div>
  )
}

const timeOf = (r: GameResult) => (r.won ? `${duration(r.ms)} · ${r.guesses}. tahmin` : `bulamadı · ${duration(r.ms)}`)

/** The end of the day's game: your time, the other's on the same word, and the running score. */
export function GameResults({
  day,
  word,
  won,
  mine,
  me,
  other,
  results,
}: {
  day: string
  word: string
  won: boolean
  mine?: GameResult
  me: Player
  other?: Player
  results: GameResult[]
}) {
  // Your own result counts even before the shared results have caught up with it.
  const days = daily(mine && !results.some((r) => r.id === mine.id) ? [...results, mine] : results)
  const theirs = other && days.find((r) => r.by === other.id && r.day === day)
  const verdict = mine && theirs ? better(mine, theirs) : null

  // Days you both played, newest first, and how many each of you won.
  const pairs = other
    ? days
        .filter((r) => r.by === me.id)
        .map((m) => [m, days.find((r) => r.by === other.id && r.day === m.day)] as const)
        .filter((p): p is readonly [GameResult, GameResult] => !!p[1])
        .sort((a, b) => b[0].day!.localeCompare(a[0].day!))
    : []
  const score = { me: 0, other: 0 }
  for (const [m, t] of pairs) {
    const b = better(m, t)
    if (b === m) score.me++
    else if (b === t) score.other++
  }
  const players = other ? [me, other] : [me]

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-surface p-4 text-center">
        <p className="label">{won ? 'Buldun' : 'Bugünün kelimesi'}</p>
        <p className="mt-1 font-display text-3xl font-semibold tracking-[0.18em]">{upper(word)}</p>
        {mine && (
          <p className="mt-2 text-sm text-muted">
            {won ? (
              <>
                <span className="font-semibold text-ink tabular-nums">{duration(mine.ms)}</span> sürede, {mine.guesses}. tahminde
              </>
            ) : (
              `Bu sefer olmadı · ${duration(mine.ms)}`
            )}
          </p>
        )}
      </div>

      {other && (
        <section aria-labelledby="same-word" className="rounded-lg border border-line bg-surface p-4">
          <h3 id="same-word" className="label mb-3">
            Bugün ikiniz
          </h3>
          {mine && theirs ? (
            <>
              <ul className="grid grid-cols-2 gap-3">
                {(
                  [
                    [me, mine],
                    [other, theirs],
                  ] as const
                ).map(([p, r]) => (
                  <li key={p.id} className={`rounded-md p-3 ${verdict === r ? 'bg-accent-soft' : 'bg-sunken'}`}>
                    <p className="flex items-center gap-1.5 font-medium">
                      {verdict === r && <Trophy className="size-4 text-doing" aria-label="Kazanan" />}
                      {p.name}
                    </p>
                    <p className="mb-2 text-xs text-muted tabular-nums">{timeOf(r)}</p>
                    <Pattern result={r} />
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm">
                {verdict === mine
                  ? mine.won && theirs.won
                    ? `Bugün sen kazandın: ${duration(theirs.ms - mine.ms)} daha hızlıydın.`
                    : `Bugün sen kazandın: ${other.name} kelimeyi bulamadı.`
                  : verdict === theirs
                    ? mine.won && theirs.won
                      ? `Bugün ${other.name} kazandı: ${duration(mine.ms - theirs.ms)} daha hızlıydı.`
                      : `Bugün ${other.name} kazandı.`
                    : 'Bugün berabere.'}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              {other.name} bugünün kelimesini henüz çözmedi. Bitirdiğinde süresi ve tahminleri burada seninkinin yanında görünür.
            </p>
          )}
        </section>
      )}

      <section aria-labelledby="scores" className="rounded-lg border border-line bg-surface p-4">
        <h3 id="scores" className="label mb-2">
          {other ? 'Skor tablosu' : 'İstatistiklerin'}
        </h3>
        {other && pairs.length > 0 && (
          <p className="mb-3 font-display text-2xl font-semibold tabular-nums">
            {me.name} {score.me} – {score.other} {other.name}
          </p>
        )}
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="pb-1 font-medium">
                <span className="sr-only">Kişi</span>
              </th>
              <th className="pb-1 text-right font-medium">Gün</th>
              <th className="pb-1 text-right font-medium">Bulunan</th>
              <th className="pb-1 text-right font-medium">En iyi</th>
              <th className="pb-1 text-right font-medium">Ortalama</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {players.map((p) => {
              const s = stats(days, p.id)
              return (
                <tr key={p.id} className="border-t border-line">
                  <th scope="row" className="py-1.5 text-left font-medium">
                    {p.name}
                  </th>
                  <td className="py-1.5 text-right">{s.played}</td>
                  <td className="py-1.5 text-right">{s.found}</td>
                  <td className="py-1.5 text-right">{s.best != null ? duration(s.best) : '–'}</td>
                  <td className="py-1.5 text-right">{s.average != null ? duration(s.average) : '–'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {other && pairs.length > 0 && (
          <>
            <div className="mt-4 mb-1.5 grid grid-cols-[1fr_auto_auto] gap-3 text-xs text-muted">
              <h4 className="label">Son günler</h4>
              <span className="w-12 text-right">{me.name}</span>
              <span className="w-12 text-right">{other.name}</span>
            </div>
            <ul className="space-y-1 text-sm">
              {pairs.slice(0, 7).map(([m, t]) => {
                const b = better(m, t)
                return (
                  <li key={m.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-3">
                    <span>
                      <span className="font-medium tracking-wider">{upper(m.word)}</span>
                      <span className="ml-2 text-xs text-faint">{fmt(m.day!, 'd MMM')}</span>
                    </span>
                    <span className={`w-12 text-right tabular-nums ${b === m ? 'font-semibold text-ink' : 'text-muted'}`}>
                      {m.won ? duration(m.ms) : '✕'}
                    </span>
                    <span className={`w-12 text-right tabular-nums ${b === t ? 'font-semibold text-ink' : 'text-muted'}`}>
                      {t.won ? duration(t.ms) : '✕'}
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}
