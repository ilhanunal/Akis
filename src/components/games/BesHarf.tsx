import { useCallback, useEffect, useRef, useState } from 'react'
import { Delete, Timer } from 'lucide-react'
import type { GameResult } from '../../types'
import { KEY_ROWS, LENGTH, LETTERS, TRIES, duration, isWord, keyMarks, mark, upper, wordOfDay, type Mark } from '../../lib/games/besHarf'
import { dayKey } from '../../lib/dates'
import { SHARED, cloudEnabled } from '../../lib/cloud/config'
import { saveRow } from '../../lib/cloud/global'
import { useGameResults, useGlobal } from '../../store/global'
import { uid } from '../../lib/id'
import { GameResults, type Player } from './GameResults'

/** One game on this device, kept across reloads. `elapsed` counts only time with the game on screen. */
interface Saved {
  day: string
  word: string
  guesses: string[]
  elapsed: number
  started: boolean
  /** Id of the saved result, once the game is over. */
  result?: string
}

const STORE = (me: string) => `akis-bes-harf:${me}`
const FLIP_STEP = 220
const FLIP_TIME = FLIP_STEP * (LENGTH - 1) + 480

function load(me: string): Saved | null {
  try {
    const raw = localStorage.getItem(STORE(me))
    return raw ? (JSON.parse(raw) as Saved) : null
  } catch {
    return null
  }
}

export const markClass: Record<Mark, string> = { hit: 'bh-hit', near: 'bh-near', miss: 'bh-miss' }

const fresh = (day: string): Saved => ({ day, word: wordOfDay(day), guesses: [], elapsed: 0, started: false })

/** Today's date key, kept current across midnight. */
function useToday() {
  const [day, setDay] = useState(() => dayKey())
  useEffect(() => {
    const check = () => setDay(dayKey())
    const t = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return day
}

/** The word of the day: one try each, and at the end your times side by side. */
export function BesHarf({ me, other }: { me: Player; other?: Player }) {
  const results = useGameResults()
  const ready = useGlobal((s) => s.ready) || !cloudEnabled
  const today = useToday()
  const [game, setGame] = useState<Saved>(() => {
    const saved = load(me.id)
    return saved?.day === today ? saved : fresh(today)
  })
  const [input, setInputState] = useState('')
  // Read by key presses, which can come faster than React redraws.
  const inputRef = useRef('')
  const setInput = useCallback((v: string) => {
    inputRef.current = v
    setInputState(v)
  }, [])
  const [note, setNote] = useState<string | null>(null)
  const [shake, setShake] = useState(false)
  const [revealing, setRevealing] = useState<number | null>(null)
  const [showEnd, setShowEnd] = useState(() => !!game.result)
  const [now, setNow] = useState(() => Date.now())
  const resumedAt = useRef<number | null>(null)
  const gameRef = useRef(game)
  gameRef.current = game

  const word = upper(game.word)
  const won = game.guesses.includes(word)
  const over = won || game.guesses.length >= TRIES || !!game.result

  const persist = useCallback(
    (next: Saved) => {
      gameRef.current = next
      localStorage.setItem(STORE(me.id), JSON.stringify(next))
      setGame(next)
    },
    [me.id],
  )

  // A new day brings a new word, unless a game from yesterday is still being played.
  useEffect(() => {
    if (game.day !== today && !game.started) persist(fresh(today))
  }, [today, game.day, game.started, persist])

  // Played already on another device: show how it went there; there is no second try.
  const playedElsewhere = results.find((r) => r.by === me.id && r.day === game.day)
  useEffect(() => {
    const g = gameRef.current
    if (!playedElsewhere || g.result) return
    resumedAt.current = null
    persist({ ...g, guesses: playedElsewhere.rows ?? g.guesses, elapsed: playedElsewhere.ms, started: true, result: playedElsewhere.id })
    setInput('')
    setShowEnd(true)
  }, [playedElsewhere, persist, setInput])

  // The clock runs only while the game is on screen: it stops when the app is hidden or left.
  const fold = useCallback(() => {
    const g = gameRef.current
    if (resumedAt.current == null || !g) return
    const next = { ...g, elapsed: g.elapsed + (Date.now() - resumedAt.current) }
    resumedAt.current = null
    gameRef.current = next
    localStorage.setItem(STORE(me.id), JSON.stringify(next))
  }, [me.id])

  useEffect(() => {
    const resume = () => {
      const g = gameRef.current
      if (g?.started && !g.result && document.visibilityState === 'visible' && resumedAt.current == null) resumedAt.current = Date.now()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        fold()
        if (gameRef.current) setGame(gameRef.current)
      } else resume()
    }
    resume()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      fold()
    }
  }, [fold, game?.word])

  const running = !!game?.started && !over
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [running])
  const elapsed = game.elapsed + (resumedAt.current != null ? Math.max(0, now - resumedAt.current) : 0)

  const flash = (text: string) => {
    setNote(text)
    setShake(true)
    setTimeout(() => setShake(false), 400)
    setTimeout(() => setNote((n) => (n === text ? null : n)), 1600)
  }

  const finish = (g: Saved, guesses: string[], didWin: boolean) => {
    const ms = g.elapsed + (resumedAt.current != null ? Date.now() - resumedAt.current : 0)
    resumedAt.current = null
    const result: GameResult = {
      id: uid(),
      game: 'bes-harf',
      word: g.word,
      day: g.day,
      rows: guesses,
      by: me.id,
      ms,
      guesses: guesses.length,
      won: didWin,
      finishedAt: new Date().toISOString(),
    }
    if (cloudEnabled) void saveRow(SHARED, 'game', result)
    else useGlobal.getState().put({ id: result.id, workspace: SHARED, kind: 'game', data: result })
    persist({ ...g, guesses, elapsed: ms, result: result.id })
    setTimeout(() => setShowEnd(true), FLIP_TIME + (didWin ? 700 : 300))
  }

  const press = (key: string) => {
    const g = gameRef.current
    if (!ready || over || revealing != null) return
    const input = inputRef.current
    if (key === 'ENTER') {
      if ([...input].length < LENGTH) return flash('Beş harf gerekli')
      if (!isWord(input)) return flash('Bu kelime listede yok')
      const guesses = [...g.guesses, input]
      setInput('')
      setRevealing(guesses.length - 1)
      setTimeout(() => setRevealing(null), FLIP_TIME)
      const didWin = input === upper(g.word)
      if (didWin || guesses.length >= TRIES) finish(g, guesses, didWin)
      else persist({ ...g, guesses })
      return
    }
    if (key === 'BACK') return setInput([...input].slice(0, -1).join(''))
    if (!LETTERS.has(key) || [...input].length >= LENGTH) return
    // The clock starts with the first letter.
    if (!g.started) {
      persist({ ...g, started: true })
      resumedAt.current = Date.now()
      setNow(Date.now())
    }
    setInput(input + key)
  }
  const pressRef = useRef(press)
  pressRef.current = press

  // Typing on a computer keyboard works too, unless a text field has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === 'Enter') pressRef.current('ENTER')
      else if (e.key === 'Backspace') pressRef.current('BACK')
      else if (e.key.length === 1) {
        const k = upper(e.key)
        if (!LETTERS.has(k)) return
        pressRef.current(k)
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // While a row is turning over, the keyboard waits for it before taking on its colours.
  const settled = revealing == null ? game.guesses : game.guesses.slice(0, revealing)
  const keys = keyMarks(settled, word)
  // Normally the saved result; on a device that hasn't loaded it yet, rebuilt from the game itself.
  const mine: GameResult | undefined =
    results.find((r) => r.id === game.result) ??
    (game.result
      ? {
          id: game.result,
          game: 'bes-harf',
          word: game.word,
          day: game.day,
          rows: game.guesses,
          by: me.id,
          ms: game.elapsed,
          guesses: game.guesses.length,
          won,
          finishedAt: '',
        }
      : undefined)

  return (
    <div className="mx-auto flex w-full max-w-[22rem] flex-col items-center">
      <div className="mb-3 flex w-full items-center justify-between text-sm text-muted">
        <span>
          {over ? (won ? 'Buldun' : 'Tahminler bitti') : `${game.guesses.length + 1}. tahmin / ${TRIES}`}
        </span>
        <span className="flex items-center gap-1.5 tabular-nums" aria-label="Süre">
          <Timer className="size-4" aria-hidden />
          {game.started ? duration(elapsed) : 'İlk harfle başlar'}
        </span>
      </div>

      {/* On a phone the tiles shrink with the screen's height, so the board and the keyboard fit together. */}
      <div
        className="relative w-full max-md:w-[min(100%,calc((100dvh-30rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))*5/6+1.5rem))]"
        style={{ perspective: 600 }}
      >
        {note && (
          <p role="status" className="pop-in absolute -top-1 left-1/2 z-10 -translate-x-1/2 rounded-md bg-ink px-3 py-1.5 text-sm text-bg shadow">
            {note}
          </p>
        )}
        <div className="grid gap-1.5" aria-label="Tahminler">
          {Array.from({ length: TRIES }, (_, row) => {
            const guess = game.guesses[row]
            const current = row === game.guesses.length && !over
            const letters = guess ? [...guess] : current ? [...input] : []
            const marks = guess ? mark(guess, word) : null
            const flipping = revealing === row
            const winRow = won && guess === word && revealing == null && showEnd
            return (
              <div
                key={row}
                className={`grid grid-cols-5 gap-1.5 ${current && shake ? 'bh-shake' : ''}`}
                aria-label={guess ? `${row + 1}. tahmin: ${guess}` : undefined}
              >
                {Array.from({ length: LENGTH }, (_, i) => {
                  const c = letters[i]
                  const m = marks?.[i]
                  return (
                    <div
                      key={i}
                      style={flipping || winRow ? { animationDelay: `${i * (flipping ? FLIP_STEP : 90)}ms` } : undefined}
                      className={`grid aspect-square place-items-center rounded-md border-2 font-display text-[clamp(1.1rem,7vw,1.75rem)] font-semibold leading-none ${
                        m ? markClass[m] : c ? 'border-muted bg-surface text-ink' : 'border-line bg-surface'
                      } ${flipping ? 'bh-flip' : ''} ${winRow ? 'bh-win' : ''} ${current && c && i === letters.length - 1 ? 'bh-pop' : ''}`}
                    >
                      {c ?? ''}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      {over && showEnd ? (
        <div className="pop-in mt-5 w-full">
          <GameResults day={game.day} word={game.word} won={won} mine={mine} me={me} other={other} results={results} />
          <NextWord day={game.day} today={today} onStart={() => persist(fresh(today))} />
        </div>
      ) : (
        <div className="mt-5 w-full space-y-1.5 select-none" aria-label="Klavye">
          {KEY_ROWS.map((row, r) => (
            <div key={r} className="flex justify-center gap-1">
              {r === 2 && (
                <button
                  onClick={() => press('ENTER')}
                  className="h-12 flex-[1.6] rounded-md bg-sunken text-[12px] font-semibold text-ink active:opacity-70"
                >
                  GİR
                </button>
              )}
              {row.map((k) => {
                const m = keys.get(k)
                return (
                  <button
                    key={k}
                    onClick={() => press(k)}
                    className={`h-12 min-w-0 flex-1 rounded-md border text-[15px] font-semibold active:opacity-70 ${
                      m ? markClass[m] : 'border-transparent bg-sunken text-ink'
                    }`}
                  >
                    {k}
                  </button>
                )
              })}
              {r === 2 && (
                <button
                  onClick={() => press('BACK')}
                  aria-label="Sil"
                  className="grid h-12 flex-[1.6] place-items-center rounded-md bg-sunken text-ink active:opacity-70"
                >
                  <Delete className="size-5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** When the next word comes: at midnight, the same moment for both of you. */
function NextWord({ day, today, onStart }: { day: string; today: string; onStart: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  if (day !== today)
    return (
      <button onClick={onStart} className="mt-4 w-full rounded-md bg-accent px-4 py-2.5 font-medium text-accent-ink">
        Bugünün kelimesi hazır
      </button>
    )
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  const mins = Math.max(1, Math.ceil((midnight.getTime() - now) / 60_000))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return (
    <p className="mt-4 text-center text-sm text-muted">
      Yeni kelime gece yarısı gelir · {h ? `${h} sa ` : ''}
      {m} dk sonra
    </p>
  )
}
