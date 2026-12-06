import { Trophy } from 'lucide-react'
import type { GameResult } from '../../types'
import { duration, upper } from '../../lib/games/besHarf'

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

const timeOf = (r: GameResult) => (r.won ? `${duration(r.ms)} · ${r.guesses} tahmin` : 'bulamadı')

/** The end of a game: your time, the other's time on the same word, and the running score. */
export function GameResults({
  word,
  won,
  mine,
  me,
  other,
  results,
}: {
  word: string
  won: boolean
  mine?: GameResult
  me: Player
  other?: Player
  results: GameResult[]
}) {
  const theirs = other && results.find((r) => r.by === other.id && r.word === word)
  const verdict = mine && theirs ? better(mine, theirs) : null

  // Words you have both played, newest first, and how many each of you won.
  const pairs = other
    ? results
        .filter((r) => r.by === me.id)
        .map((m) => [m, results.find((r) => r.by === other.id && r.word === m.word)] as const)
        .filter((p): p is readonly [GameResult, GameResult] => !!p[1])
        .reverse()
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
        <p className="label">{won ? 'Buldun' : 'Kelime'}</p>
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
          <h3 id="same-word" className="label mb-2">
            Aynı kelimede
          </h3>
          {mine && theirs ? (
            <>
              <ul className="space-y-1.5 text-sm">
                {[
                  [me, mine],
                  [other, theirs],
                ].map(([p, r]) => (
                  <li key={(p as Player).id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium">
                      {verdict === r && <Trophy className="size-4 text-doing" aria-label="Daha iyi" />}
                      {(p as Player).name}
                    </span>
                    <span className="tabular-nums text-muted">{timeOf(r as GameResult)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-line pt-2 text-sm">
                {verdict === mine
                  ? mine.won && theirs.won
                    ? `${duration(theirs.ms - mine.ms)} daha hızlıydın.`
                    : `${other.name} bu kelimeyi bulamamıştı.`
                  : verdict === theirs
                    ? mine.won && theirs.won
                      ? `${other.name} ${duration(mine.ms - theirs.ms)} daha hızlıydı.`
                      : `${other.name} bulmuştu.`
                    : 'Berabere.'}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              {other.name} bu kelimeyi henüz oynamadı. Sıradaki oyununda ona da bu kelime gelecek; bitirince süreleriniz burada yan yana
              görünür.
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
              <th className="pb-1 font-medium">{other ? '' : ' '}</th>
              <th className="pb-1 text-right font-medium">Oyun</th>
              <th className="pb-1 text-right font-medium">Bulunan</th>
              <th className="pb-1 text-right font-medium">En iyi</th>
              <th className="pb-1 text-right font-medium">Ortalama</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {players.map((p) => {
              const s = stats(results, p.id)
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
            <h4 className="label mt-4 mb-1.5">Son ortak kelimeler</h4>
            <ul className="space-y-1 text-sm">
              {pairs.slice(0, 6).map(([m, t]) => {
                const b = better(m, t)
                return (
                  <li key={m.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-3">
                    <span className="font-medium tracking-wider">{upper(m.word)}</span>
                    <span className={`tabular-nums ${b === m ? 'font-semibold text-ink' : 'text-muted'}`}>
                      {m.won ? duration(m.ms) : '✕'}
                    </span>
                    <span className={`w-14 text-right tabular-nums ${b === t ? 'font-semibold text-ink' : 'text-muted'}`}>
                      {t.won ? duration(t.ms) : '✕'}
                    </span>
                  </li>
                )
              })}
            </ul>
            <p className="mt-1 text-right text-xs text-faint">
              {me.name} · {other.name}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
