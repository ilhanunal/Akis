import { useState } from 'react'
import { Trophy } from 'lucide-react'
import { fmt } from '../../../lib/dates'
import { targetLabel, type TavlaMatch } from '../../../lib/games/tavlaMatch'

interface Who {
  id: string
  name: string
}

/** "24 dk", "1 sa 05 dk". */
function length(m: TavlaMatch) {
  if (!m.startedAt || !m.finishedAt) return ''
  const min = Math.max(1, Math.round((Date.parse(m.finishedAt) - Date.parse(m.startedAt)) / 60_000))
  return min < 60 ? `${min} dk` : `${Math.floor(min / 60)} sa ${String(min % 60).padStart(2, '0')} dk`
}

/** Finished matches, newest first, with the running tally between the two of you. */
export function TavlaHistory({ matches, me, other }: { matches: TavlaMatch[]; me: Who; other: Who }) {
  const [all, setAll] = useState(false)
  const list = [...matches].sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))
  const people = [me, other]
  const tally = Object.fromEntries(
    people.map((p) => {
      const games = matches.flatMap((m) => m.games)
      return [
        p.id,
        {
          matches: matches.filter((m) => m.winner === p.id).length,
          games: games.filter((g) => g.winner === p.id).length,
          mars: games.filter((g) => g.winner === p.id && g.mars).length,
        },
      ]
    }),
  )
  const shown = all ? list : list.slice(0, 8)

  return (
    <section aria-labelledby="tavla-history" className="rounded-lg border border-line bg-surface p-4">
      <h3 id="tavla-history" className="label mb-3">
        Tavla geçmişi
      </h3>
      {!list.length ? (
        <p className="text-sm text-muted">Henüz biten maç yok. İlk maçın sonucu burada görünür.</p>
      ) : (
        <>
          <p className="mb-3 font-display text-2xl font-semibold tabular-nums">
            {me.name} {tally[me.id].matches} – {tally[other.id].matches} {other.name}
          </p>
          <table className="mb-4 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="pb-1 font-medium">
                  <span className="sr-only">Kişi</span>
                </th>
                <th className="pb-1 text-right font-medium">Maç</th>
                <th className="pb-1 text-right font-medium">Oyun</th>
                <th className="pb-1 text-right font-medium">Mars</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {people.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <th scope="row" className="py-1.5 text-left font-medium">
                    {p.name}
                  </th>
                  <td className="py-1.5 text-right">{tally[p.id].matches}</td>
                  <td className="py-1.5 text-right">{tally[p.id].games}</td>
                  <td className="py-1.5 text-right">{tally[p.id].mars}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h4 className="label mb-1.5">Son maçlar</h4>
          <ul className="divide-y divide-line text-sm">
            {shown.map((m) => {
              const [w, b] = [m.sides.w, m.sides.b ?? '']
              const nameOf = (id: string) => (id === me.id ? me.name : id === other.id ? other.name : id)
              const mars = m.games.filter((g) => g.mars).length
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    <Trophy className={`size-4 shrink-0 ${m.winner === me.id ? 'text-doing' : 'text-faint'}`} aria-hidden />
                    <span className="truncate">
                      <span className={m.winner === w ? 'font-semibold' : ''}>{nameOf(w)}</span>{' '}
                      <span className="tabular-nums">
                        {m.score[w] ?? 0} – {m.score[b] ?? 0}
                      </span>{' '}
                      <span className={m.winner === b ? 'font-semibold' : ''}>{nameOf(b)}</span>
                    </span>
                  </span>
                  <span className="text-xs text-muted">
                    {targetLabel(m.target)}
                    {mars ? ` · ${mars} mars` : ''}
                    {m.resignedBy ? ` · ${nameOf(m.resignedBy)} pes etti` : ''}
                    {length(m) ? ` · ${length(m)}` : ''}
                  </span>
                  <span className="w-full text-xs text-faint sm:w-auto">{m.finishedAt ? fmt(m.finishedAt, 'd MMM, HH:mm') : ''}</span>
                </li>
              )
            })}
          </ul>
          {list.length > shown.length && (
            <button onClick={() => setAll(true)} className="mt-2 text-sm text-muted hover:text-ink hover:underline">
              Tümünü göster ({list.length})
            </button>
          )}
        </>
      )}
    </section>
  )
}
