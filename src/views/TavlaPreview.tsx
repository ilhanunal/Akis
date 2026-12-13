import { useMemo, useState } from 'react'
import { Table, type Live } from '../components/games/tavla/Table'
import { join, newLobby, type TavlaMatch } from '../lib/games/tavlaMatch'
import { TAVLA_THEMES } from '../lib/games/tavlaThemes'
import type { Board } from '../lib/games/tavla'

/** Late in a game: both sides bearing off, one hit checker on the bar. */
function endgame(): Board {
  const points = Array(24).fill(0)
  points[0] = 2
  points[2] = 3
  points[4] = 2
  points[23] = -3
  points[21] = -2
  points[19] = -1
  points[10] = -1
  return { points, bar: { w: 1, b: 0 }, off: { w: 7, b: 8 } }
}

/** Dev only: one screen plays both sides, to try the table without the database. */
export function TavlaPreview() {
  const fresh = () => join(newLobby('ilhan', 3), 'sedef')
  const [match, setMatch] = useState<TavlaMatch>(fresh)
  const [theme, setTheme] = useState('ceviz')
  const [sound, setSound] = useState(true)
  const [duo, setDuo] = useState(false)
  // In the two-screen view each screen's moves reach the other as they are made, as online.
  const [live, setLive] = useState<Record<string, Live | null>>({})
  const sendFrom = useMemo(
    () => ({
      ilhan: (l: Live) => setLive((x) => ({ ...x, ilhan: l })),
      sedef: (l: Live) => setLive((x) => ({ ...x, sedef: l })),
    }),
    [],
  )
  return (
    <div className={`mx-auto ${duo ? 'max-w-6xl' : 'max-w-3xl'}`}>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        {TAVLA_THEMES.map((t) => (
          <button key={t.id} onClick={() => setTheme(t.id)} className={`rounded-full border px-3 py-1 ${theme === t.id ? 'border-ink font-medium' : 'border-line'}`}>
            {t.name}
          </button>
        ))}
        <button onClick={() => setMatch(fresh())} className="rounded-full border border-line px-3 py-1">
          Yeni maç
        </button>
        <button onClick={() => setDuo(!duo)} className={`rounded-full border px-3 py-1 ${duo ? 'border-ink font-medium' : 'border-line'}`}>
          İki ekran
        </button>
        <button
          onClick={() => {
            const points = Array(24).fill(0)
            points[0] = 1
            points[23] = -15
            setMatch((m) => ({ ...m, board: { points, bar: { w: 0, b: 0 }, off: { w: 14, b: 0 } }, last: undefined, dice: undefined, turn: 'w', opening: undefined }))
          }}
          className="rounded-full border border-line px-3 py-1"
        >
          Son taş
        </button>
        <button
          onClick={() => setMatch((m) => ({ ...m, board: endgame(), last: undefined, dice: undefined, turn: 'w', opening: undefined }))}
          className="rounded-full border border-line px-3 py-1"
        >
          Oyun sonu
        </button>
      </div>
      {duo ? (
        <div className="grid gap-6 md:grid-cols-2">
          {(['ilhan', 'sedef'] as const).map((who) => (
            <Table
              key={who}
              match={match}
              me={who}
              names={{ ilhan: 'İlhan', sedef: 'Sedef' }}
              colors={{ ilhan: '#1F6F66', sedef: '#A04E7B' }}
              themeId={theme}
              sound={sound && who === 'ilhan'}
              onSound={setSound}
              onSave={setMatch}
              live={live[who === 'ilhan' ? 'sedef' : 'ilhan']}
              onLive={sendFrom[who]}
              otherHere
            />
          ))}
        </div>
      ) : (
        <Table
          match={match}
          me="ilhan"
          names={{ ilhan: 'İlhan', sedef: 'Sedef' }}
          colors={{ ilhan: '#1F6F66', sedef: '#A04E7B' }}
          themeId={theme}
          sound={sound}
          onSound={setSound}
          onSave={setMatch}
          hotseat
          onRematch={() => setMatch(fresh())}
        />
      )}
      <pre className="mt-4 overflow-auto text-xs text-faint" data-testid="state">
        {JSON.stringify({ turn: match.turn, dice: match.dice, seq: match.seq, score: match.score, status: match.status }, null, 0)}
      </pre>
    </div>
  )
}
