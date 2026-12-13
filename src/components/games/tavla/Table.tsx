import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Flag, RotateCcw, Check, Volume2, VolumeX, Trophy } from 'lucide-react'
import {
  applyMoves,
  diceLeft,
  legalMoves,
  other,
  pipCount,
  type Board,
  type Loc,
  type Move,
  type Side,
} from '../../../lib/games/tavla'
import { commitTurn, nextGame, personAt, resign, sideOf, targetLabel, throwDice, type TavlaMatch } from '../../../lib/games/tavlaMatch'
import { tavlaTheme, type CheckerLook, type TavlaTheme } from '../../../lib/games/tavlaThemes'
import { checkerSound, hitSound, unlockSound } from '../../../lib/games/tavlaSound'
import { haptic } from '../../../lib/haptics'
import { BoardArt } from './BoardArt'
import { Dice, ROLL_MS, type DiePlace } from './Dice'
import { BAR_X, BOTTOM, D, FIELD_END, H, LEFT, MID, RIGHT, SLICE, TOP, TRAY_W, TRAY_X, W, landing, locate, spot } from './geometry'
import { buildPieces, reconcile, topPiece, type Piece } from './pieces'

export interface Live {
  seq: number
  roll: number
  moves: Move[]
}

export interface TableProps {
  match: TavlaMatch
  /** Person id of whoever is looking. */
  me: string
  names: Record<string, string>
  colors: Record<string, string>
  themeId: string
  sound: boolean
  onSound: (on: boolean) => void
  onSave: (next: TavlaMatch) => void
  /** The other's moves of a turn still being played, as they make them. */
  live?: Live | null
  /** Sends my moves of the turn in progress to the other screen. */
  onLive?: (live: Live) => void
  /** Whether the other is at the table right now; undefined when unknown. */
  otherHere?: boolean
  onRematch?: () => void
  onLeave?: () => void
  /** Preview only: one screen plays both sides. */
  hotseat?: boolean
}

const sameBoard = (a: Board, b: Board) =>
  a.bar.w === b.bar.w && a.bar.b === b.bar.b && a.off.w === b.off.w && a.off.b === b.off.b && a.points.every((v, i) => v === b.points[i])

const STEP_MS = 520
const NO_MOVES_MS = 1700

const checkerStyle = (look: CheckerLook): CSSProperties =>
  ({ '--base': look.base, '--rim': look.rim, '--shine': look.shine, '--ring': look.ring, '--label': look.text }) as CSSProperties

const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` })

/** The table: the board, the checkers and dice on it, and the controls for the turn. */
export function Table({ match, me, names, colors, themeId, sound, onSound, onSave, live, onLive, otherHere, onRematch, onLeave, hotseat }: TableProps) {
  const theme = tavlaTheme(themeId)
  const mine = sideOf(match, me)
  // Who is looking decides which way the board faces; in the preview it stays the light side's.
  const viewSide: Side = hotseat ? 'w' : (mine ?? 'w')
  const turn = match.turn
  const playing = match.status === 'playing' && !match.between && !!turn
  const acting: Side | undefined = hotseat ? turn : mine
  const myTurn = playing && turn === acting
  const otherId = mine ? personAt(match, other(mine)) : undefined

  // My moves in the turn being played; they belong to one throw and are dropped with it.
  const turnKey = `${match.id}:${match.seq}:${match.roll}`
  const [movesState, setMovesState] = useState<{ key: string; moves: Move[] }>({ key: turnKey, moves: [] })
  const moves = movesState.key === turnKey ? movesState.moves : []
  const setMoves = useCallback((m: Move[]) => setMovesState({ key: turnKey, moves: m }), [turnKey])

  const [selected, setSelected] = useState<Loc | null>(null)
  const [confirmResign, setConfirmResign] = useState(false)

  // A throw that arrives after the table opened is animated, and so is one made just before it opened
  // (the opening throw, made as the other sat down). Input waits until the dice settle.
  const initialSeen = useRef(
    match.rolledAt && Math.abs(Date.now() - Date.parse(match.rolledAt)) < 6000 ? match.roll - 1 : match.roll,
  )
  const seenRoll = useRef(initialSeen.current)
  const [rollingKey, setRollingKey] = useState<number | null>(initialSeen.current < match.roll ? match.roll : null)
  useEffect(() => {
    if (match.roll === seenRoll.current) return
    seenRoll.current = match.roll
    setRollingKey(match.roll)
  }, [match.roll])
  useEffect(() => {
    if (rollingKey === null) return
    const t = setTimeout(() => setRollingKey(null), ROLL_MS + 150)
    return () => clearTimeout(t)
  }, [rollingKey])
  const rolling = rollingKey !== null

  // What the board should show now: the turn in progress (mine, or the other's as they play it), or
  // the last finished turn, which lets a screen that missed it play it out.
  const path = useMemo(() => {
    if (playing && turn && myTurn && moves.length) return { base: match.board, side: turn, moves }
    if (playing && turn && !myTurn && live && live.seq === match.seq && live.roll === match.roll && live.moves.length)
      return { base: match.board, side: turn, moves: live.moves }
    if (match.last) return { base: match.last.before, side: match.last.side, moves: match.last.moves }
    return null
  }, [playing, turn, myTurn, moves, live, match.board, match.seq, match.roll, match.last])
  const target = useMemo(() => {
    if (path && path.base === match.board) return applyMoves(path.base, path.side, path.moves)
    return match.board
  }, [path, match.board])

  // ---- Checkers: step the shown position towards the target, one move at a time ----
  const [pieces, setPieces] = useState<Piece[]>(() => buildPieces(target))
  const shown = useRef<Board>(target)
  const timers = useRef<number[]>([])
  useEffect(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    if (sameBoard(shown.current, target)) return
    let steps: Board[] = []
    if (path) {
      for (let k = 0; k < path.moves.length; k++) {
        if (sameBoard(applyMoves(path.base, path.side, path.moves.slice(0, k)), shown.current)) {
          for (let j = k + 1; j <= path.moves.length; j++) steps.push(applyMoves(path.base, path.side, path.moves.slice(0, j)))
          break
        }
      }
    }
    if (!steps.length || !sameBoard(steps[steps.length - 1], target)) steps = [target]
    steps.forEach((b, i) => {
      const run = () => {
        shown.current = b
        setPieces((p) => reconcile(p, b))
      }
      if (i === 0) run()
      else timers.current.push(window.setTimeout(run, i * STEP_MS))
    })
  }, [target, path])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // ---- Size: pixels per board unit, for animations and the dice ----
  const boardRef = useRef<HTMLDivElement>(null)
  const [unit, setUnit] = useState(0)
  useLayoutEffect(() => {
    const el = boardRef.current
    if (!el) return
    const measure = () => setUnit(el.clientWidth / W)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // ---- Where each checker sits, and animating the ones that moved ----
  const placed = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of pieces) counts.set(`${p.side}:${p.loc}`, (counts.get(`${p.side}:${p.loc}`) ?? 0) + 1)
    return pieces.map((p) => ({ p, at: spot(p.loc, p.side, p.k, counts.get(`${p.side}:${p.loc}`)!, viewSide) }))
  }, [pieces, viewSide])

  const els = useRef(new Map<string, HTMLDivElement>())
  const prev = useRef(new Map<string, { x: number; y: number; loc: Loc }>())
  const dropFrom = useRef<{ id: string; x: number; y: number } | null>(null)
  const soundRef = useRef(sound)
  soundRef.current = sound

  useLayoutEffect(() => {
    const before = prev.current
    const next = new Map<string, { x: number; y: number; loc: Loc }>()
    for (const { p, at } of placed) next.set(p.id, { x: at.x, y: at.y, loc: p.loc })
    prev.current = next
    if (!unit || !before.size) return

    let moverMs = 0
    const changes: { id: string; from: { x: number; y: number }; to: { x: number; y: number; loc: Loc }; moved: boolean }[] = []
    for (const [id, to] of next) {
      const was = before.get(id)
      if (!was) continue
      const drop = dropFrom.current?.id === id ? dropFrom.current : null
      const from = drop ?? was
      if (from.x === to.x && from.y === to.y) continue
      changes.push({ id, from, to, moved: was.loc !== to.loc })
    }
    dropFrom.current = null
    const hits = changes.filter((c) => c.moved && c.to.loc === 'bar').length
    for (const c of changes) {
      const el = els.current.get(c.id)
      if (!el) continue
      el.getAnimations().forEach((a) => a.cancel())
      const dx = (c.from.x - c.to.x) * unit
      const dy = (c.from.y - c.to.y) * unit
      const dist = Math.hypot(c.from.x - c.to.x, c.from.y - c.to.y)
      if (c.moved) {
        const isHit = c.to.loc === 'bar' && changes.some((o) => o.moved && o.to.loc !== 'bar')
        const ms = Math.min(780, Math.max(340, 280 + dist * 0.55))
        const delay = isHit ? moverMs * 0.72 : 0
        if (!isHit) moverMs = Math.max(moverMs, ms)
        el.animate(
          [
            { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(1.02)`, zIndex: 50, filter: 'drop-shadow(0 0 0 transparent)' },
            {
              offset: 0.5,
              transform: `translate(-50%, -50%) translate(${dx * 0.5}px, ${dy * 0.5}px) scale(1.17)`,
              zIndex: 50,
              filter: `drop-shadow(0 ${10 * unit}px ${8 * unit}px rgba(0,0,0,0.45))`,
            },
            { offset: 0.88, transform: 'translate(-50%, -50%) scale(0.97)', zIndex: 50, filter: 'drop-shadow(0 0 0 transparent)' },
            { transform: 'translate(-50%, -50%) scale(1)', zIndex: 50, filter: 'drop-shadow(0 0 0 transparent)' },
          ],
          { duration: ms, delay, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'backwards' },
        )
        if (soundRef.current) (isHit ? hitSound : checkerSound)((delay + ms * 0.88) / 1000, c.to.loc === 'off')
      } else {
        el.animate([{ transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px)` }, { transform: 'translate(-50%, -50%)' }], {
          duration: 240,
          easing: 'ease-out',
        })
      }
    }
    if (hits && soundRef.current) haptic('tick')
  }, [placed, unit])

  // ---- Legal moves ----
  const now = useMemo(() => (turn ? applyMoves(match.board, turn, moves) : match.board), [match.board, turn, moves])
  const left = useMemo(() => (myTurn && match.dice ? diceLeft(match.dice, moves) : []), [myTurn, match.dice, moves])
  const legal = useMemo(() => (myTurn && turn && !rolling && left.length ? legalMoves(now, turn, left) : []), [myTurn, turn, rolling, left, now])
  const sources = useMemo(() => new Set(legal.map((m) => String(m.from))), [legal])
  const targetsFrom = useCallback((from: Loc | null) => (from === null ? [] : legal.filter((m) => String(m.from) === String(from))), [legal])
  const pick = useCallback(
    (from: Loc, to: Loc) => {
      const options = legal.filter((m) => String(m.from) === String(from) && String(m.to) === String(to))
      return options.sort((a, b) => a.die - b.die)[0]
    },
    [legal],
  )

  const play = useCallback(
    (m: Move) => {
      setMoves([...moves, m])
      setSelected(null)
      haptic('tick')
    },
    [moves, setMoves],
  )

  // My moves go to the other screen as I make them.
  useEffect(() => {
    if (myTurn && !hotseat) onLive?.({ seq: match.seq, roll: match.roll, moves })
  }, [moves, myTurn, hotseat, onLive, match.seq, match.roll])

  const turnOver = myTurn && !!match.dice && !rolling && legal.length === 0
  const commit = useCallback(() => {
    if (!myTurn) return
    onSave(commitTurn(match, moves))
    setSelected(null)
  }, [myTurn, match, moves, onSave])

  // No move at all with this throw: say so, then pass.
  const blocked = turnOver && moves.length === 0
  useEffect(() => {
    if (!blocked) return
    const t = setTimeout(commit, NO_MOVES_MS)
    return () => clearTimeout(t)
  }, [blocked, commit])

  // ---- Pointer: tap to select and tap a target, or drag a checker ----
  const drag = useRef<{ id: string; from: Loc; sx: number; sy: number; active: boolean; pointer: number } | null>(null)
  const [hover, setHover] = useState<Loc | null>(null)
  const [dragFrom, setDragFrom] = useState<Loc | null>(null)

  const toUnits = (e: React.PointerEvent) => {
    const r = boardRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (sound) unlockSound()
    if (!myTurn || !legal.length || e.button > 0) return
    const { x, y } = toUnits(e)
    const loc = locate(x, y, viewSide)
    if (loc === null || !sources.has(String(loc)) || !turn) return
    const top = topPiece(pieces, turn, loc)
    if (!top) return
    drag.current = { id: top.id, from: loc, sx: e.clientX, sy: e.clientY, active: false, pointer: e.pointerId }
    boardRef.current?.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    const dx = e.clientX - d.sx
    const dy = e.clientY - d.sy
    if (!d.active && Math.hypot(dx, dy) < 7) return
    if (!d.active) {
      d.active = true
      setDragFrom(d.from)
      setSelected(null)
    }
    const el = els.current.get(d.id)
    if (el) {
      el.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(1.15)`
      el.style.zIndex = '60'
      el.classList.add('tv-lifted')
    }
    const { x, y } = toUnits(e)
    const over = locate(x, y, viewSide)
    const ok = over !== null && !!pick(d.from, over)
    setHover((h) => (ok ? (String(h) === String(over) ? h : over) : null))
  }

  const endDrag = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current
    drag.current = null
    setHover(null)
    setDragFrom(null)
    if (!d) {
      if (!cancelled) tap(e)
      return
    }
    const el = els.current.get(d.id)
    const reset = () => {
      if (!el) return
      el.style.transform = ''
      el.style.zIndex = ''
      el.classList.remove('tv-lifted')
    }
    if (!d.active) {
      reset()
      if (!cancelled) tap(e)
      return
    }
    const { x, y } = toUnits(e)
    const to = cancelled ? null : locate(x, y, viewSide)
    const m = to !== null ? pick(d.from, to) : undefined
    const start = prev.current.get(d.id)
    reset()
    if (m && start) {
      dropFrom.current = { id: d.id, x: start.x + (e.clientX - d.sx) / unit, y: start.y + (e.clientY - d.sy) / unit }
      play(m)
    } else if (el) {
      el.animate(
        [{ transform: `translate(-50%, -50%) translate(${e.clientX - d.sx}px, ${e.clientY - d.sy}px) scale(1.15)` }, { transform: 'translate(-50%, -50%)' }],
        { duration: 260, easing: 'cubic-bezier(.3,.7,.3,1)' },
      )
    }
  }

  const tap = (e: React.PointerEvent) => {
    if (!myTurn || !legal.length) return
    const { x, y } = toUnits(e)
    const loc = locate(x, y, viewSide)
    if (loc === null) return setSelected(null)
    if (selected !== null && String(selected) !== String(loc)) {
      const m = pick(selected, loc)
      if (m) return play(m)
    }
    if (sources.has(String(loc))) setSelected(String(selected) === String(loc) ? null : loc)
    else setSelected(null)
  }

  // ---- Dice on the table ----
  const diceView = useMemo((): { places: DiePlace[]; owner: Side; key: number } | null => {
    let values: number[] | undefined
    let owner: Side | undefined
    let used: boolean[] = []
    if (match.dice && turn && match.status === 'playing') {
      values = match.dice
      owner = turn
      const played = myTurn ? moves : live && live.seq === match.seq && live.roll === match.roll ? live.moves : []
      const rest = diceLeft(match.dice, played)
      if (match.dice[0] === match.dice[1]) used = [rest.length < 3, rest.length < 1]
      else used = match.dice.map((v) => !rest.includes(v))
    } else if (match.last?.dice.length && !(myTurn && match.last.side === viewSide)) {
      // The last throw stays on the table until the next one, unless the roll button sits there.
      values = match.last.dice
      owner = match.last.side
      used = values.map(() => true)
    }
    if (!values || !owner) return null
    // Each player throws into the board on their right: mine is the right half, the other's the left.
    const cx = owner === viewSide ? (RIGHT + FIELD_END) / 2 : (LEFT + BAR_X) / 2
    return {
      owner,
      key: match.roll,
      places: values.map((v, i) => ({ value: v, x: cx + (i === 0 ? -42 : 42), y: MID + (i === 0 ? -8 : 10), used: used[i] ?? false })),
    }
  }, [match.dice, match.last, match.status, match.roll, match.seq, turn, myTurn, moves, live, viewSide])

  // ---- Highlights ----
  const focus = dragFrom ?? selected
  const targets = targetsFrom(focus)
  const movableTops = useMemo(() => {
    if (!myTurn || !turn || focus !== null) return new Set<string>()
    return new Set([...sources].map((s) => topPiece(pieces, turn, s === 'bar' ? 'bar' : Number(s))?.id).filter(Boolean) as string[])
  }, [myTurn, turn, focus, sources, pieces])

  const nameOf = (side: Side) => names[personAt(match, side) ?? ''] ?? (side === 'w' ? 'Açık' : 'Koyu')
  const lookOf = (side: Side) => (side === 'w' ? theme.light : theme.dark)
  const remaining = myTurn && match.dice ? diceLeft(match.dice, moves) : []
  const doubles = match.dice && match.dice[0] === match.dice[1]

  const status = (() => {
    if (match.status === 'done') return null
    if (match.between) return null
    if (!turn) return null
    const who = nameOf(turn)
    if (match.opening && !moves.length)
      return `${nameOf('w')} ${match.opening.w}, ${nameOf('b')} ${match.opening.b} attı: ${who} başlıyor.`
    if (!myTurn) return match.dice ? `${who} oynuyor…` : `${who} zar atacak…`
    if (!match.dice)
      return match.last && !match.last.moves.length && match.last.side !== turn
        ? `${nameOf(match.last.side)} bu turda oynayamadı. Sıra sende: zarını at.`
        : 'Sıra sende: zarını at.'
    if (rolling) return 'Zarlar yuvarlanıyor…'
    if (blocked) return 'Bu zarla oynayacak hamle yok, sıra geçiyor.'
    if (turnOver) return 'Hamlen bitti. Onayla ya da geri al.'
    if (now.bar[turn]) return 'Önce kırık taşını oyuna sok.'
    return doubles ? `Çift ${match.dice[0]}: ${remaining.length} hamle kaldı.` : 'Taşını seç ve gideceği yere dokun ya da sürükle.'
  })()

  const opponentSide = other(viewSide)
  return (
    <div className="select-none">
      <PlayerBar
        name={nameOf(opponentSide)}
        color={colors[personAt(match, opponentSide) ?? ''] ?? '#888'}
        look={lookOf(opponentSide)}
        pips={pipCount(target, opponentSide)}
        score={match.score[personAt(match, opponentSide) ?? ''] ?? 0}
        target={match.target}
        active={playing && turn === opponentSide}
        note={!hotseat && otherHere === false && match.status === 'playing' ? 'masada değil' : undefined}
      />

      <div
        ref={boardRef}
        className="tv-board relative my-2 aspect-[5/4] w-full touch-none overflow-hidden rounded-[2.2%] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.55)]"
        style={{ '--u': unit } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e)}
        onPointerCancel={(e) => endDrag(e, true)}
      >
        <BoardArt theme={theme} />

        {/* Places the chosen checker can go */}
        {targets.map((m) => {
          const at = landing(now, m.to, turn!, viewSide)
          if (m.to === 'off') {
            const mineOff = turn === viewSide
            return (
              <div
                key={`t-off-${m.die}`}
                className={`tv-target-tray ${String(hover) === 'off' ? 'is-hover' : ''}`}
                style={{
                  left: `${(TRAY_X / W) * 100}%`,
                  width: `${(TRAY_W / W) * 100}%`,
                  top: `${((mineOff ? MID + 4 : TOP) / H) * 100}%`,
                  height: `${((BOTTOM - MID - 4) / H) * 100}%`,
                  '--glow': theme.glow,
                } as CSSProperties}
              />
            )
          }
          return (
            <div
              key={`t-${m.to}`}
              className={`tv-target ${String(hover) === String(m.to) ? 'is-hover' : ''}`}
              style={{ ...pct(at.x, at.y), width: `${(D / W) * 100}%`, height: `${(D / H) * 100}%`, '--glow': theme.glow } as CSSProperties}
            />
          )
        })}

        {/* Checkers */}
        {placed.map(({ p, at }) => {
          const look = lookOf(p.side)
          const isSel = focus !== null && turn === p.side && String(p.loc) === String(focus) && topPiece(pieces, p.side, p.loc)?.id === p.id
          return (
            <div
              key={p.id}
              ref={(el) => {
                if (el) els.current.set(p.id, el)
                else els.current.delete(p.id)
              }}
              className={`tv-checker ${at.slice ? 'is-slice' : ''} ${isSel ? 'is-selected' : ''} ${movableTops.has(p.id) ? 'is-movable' : ''}`}
              style={{
                ...pct(at.x, at.y),
                width: `${((at.slice ? D - 4 : D) / W) * 100}%`,
                height: `${((at.slice ? SLICE : D) / H) * 100}%`,
                // Seen from your side of the table, the nearer checker hides the edge of the one behind it.
                zIndex: at.slice ? 5 + p.k : 10 + Math.round(at.y / 30),
                '--glow': theme.glow,
                ...checkerStyle(look),
              } as CSSProperties}
            />
          )
        })}

        {/* How many are in a tall stack */}
        <StackCounts pieces={pieces} viewSide={viewSide} theme={theme} />

        {diceView && (
          <Dice
            dice={diceView.places}
            rollKey={diceView.key}
            fromBottom={diceView.owner === viewSide}
            theme={theme}
            unit={unit}
            sound={sound}
            initialSeen={initialSeen.current}
          />
        )}

        {myTurn && !match.dice && (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              unlockSound()
              haptic('tick')
              onSave(throwDice(match))
            }}
            className="tv-roll absolute z-40 -translate-x-1/2 -translate-y-1/2"
            style={{ ...pct((RIGHT + FIELD_END) / 2, MID), '--glow': theme.glow } as CSSProperties}
          >
            Zar at
          </button>
        )}

        {(match.between || match.status === 'done') && (
          <EndCard
            match={match}
            me={me}
            names={names}
            hotseat={hotseat}
            onNext={() => onSave(nextGame(match))}
            onRematch={onRematch}
            onLeave={onLeave}
          />
        )}
      </div>

      <PlayerBar
        name={hotseat ? nameOf(viewSide) : `${nameOf(viewSide)} (sen)`}
        color={colors[personAt(match, viewSide) ?? ''] ?? '#888'}
        look={lookOf(viewSide)}
        pips={pipCount(target, viewSide)}
        score={match.score[personAt(match, viewSide) ?? ''] ?? 0}
        target={match.target}
        active={playing && turn === viewSide}
      />

      <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2">
        <p role="status" aria-live="polite" className="min-w-0 flex-1 text-sm text-muted">
          {status}
        </p>
        {myTurn && moves.length > 0 && (
          <button
            onClick={() => setMoves(moves.slice(0, -1))}
            className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm hover:bg-sunken"
          >
            <RotateCcw className="size-4" /> Geri al
          </button>
        )}
        {turnOver && moves.length > 0 && (
          <button onClick={commit} className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink">
            <Check className="size-4" /> Hamleyi bitir
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm text-muted">
        <span>{targetLabel(match.target)}</span>
        {otherId && match.status === 'playing' && !hotseat && (
          <span className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${otherHere ? 'bg-accent' : 'bg-faint'}`} aria-hidden />
            {names[otherId]} {otherHere ? 'masada' : 'masada değil'}
          </span>
        )}
        <span className="flex-1" />
        <button
          onClick={() => onSound(!sound)}
          className="grid size-9 place-items-center rounded-md hover:bg-sunken hover:text-ink"
          aria-label={sound ? 'Sesi kapat' : 'Sesi aç'}
          aria-pressed={sound}
        >
          {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
        </button>
        {match.status === 'playing' && !hotseat && (
          confirmResign ? (
            <span className="flex items-center gap-1">
              <span className="text-ink">Maç {otherId ? names[otherId] : 'rakibine'} verilsin mi?</span>
              <button onClick={() => setConfirmResign(false)} className="rounded-md px-2 py-1.5 hover:bg-sunken">
                Vazgeç
              </button>
              <button onClick={() => onSave(resign(match, me))} className="rounded-md bg-danger px-2.5 py-1.5 font-medium text-white">
                Pes et
              </button>
            </span>
          ) : (
            <button onClick={() => setConfirmResign(true)} className="flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-sunken hover:text-ink">
              <Flag className="size-4" /> Pes et
            </button>
          )
        )}
      </div>
    </div>
  )
}

/** Name, colour, race count and score of one player, above or below the board. */
function PlayerBar({
  name,
  color,
  look,
  pips,
  score,
  target,
  active,
  note,
}: {
  name: string
  color: string
  look: CheckerLook
  pips: number
  score: number
  target: number
  active: boolean
  note?: string
}) {
  return (
    <div className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors ${active ? 'bg-accent-soft' : ''}`}>
      <span className="tv-chip size-6 shrink-0 rounded-full" style={checkerStyle(look)} aria-hidden />
      <span className="min-w-0 truncate font-medium">
        <span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: color }} aria-hidden />
        {name}
      </span>
      {active && <span className="tv-turn-dot" aria-label="Sıra onda" />}
      {note && <span className="text-xs text-faint">{note}</span>}
      <span className="ml-auto text-xs text-muted tabular-nums" title="Kalan yol (pip)">
        {pips} pip
      </span>
      {target > 1 && (
        <span className="rounded-md bg-sunken px-2 py-0.5 text-sm font-semibold tabular-nums" aria-label={`Puan ${score}`}>
          {score}
        </span>
      )}
    </div>
  )
}

/** Small numbers on stacks taller than five, where the checkers overlap. */
function StackCounts({ pieces, viewSide, theme }: { pieces: Piece[]; viewSide: Side; theme: TavlaTheme }) {
  const tall = new Map<string, { loc: Loc; side: Side; n: number }>()
  for (const p of pieces) {
    if (p.loc === 'off') continue
    const k = `${p.side}:${p.loc}`
    const t = tall.get(k) ?? { loc: p.loc, side: p.side, n: 0 }
    t.n++
    tall.set(k, t)
  }
  return (
    <>
      {[...tall.values()]
        .filter((t) => t.n > 5 || (t.loc === 'bar' && t.n > 1))
        .map((t) => {
          const at = spot(t.loc, t.side, t.n - 1, t.n, viewSide)
          const look = t.side === 'w' ? theme.light : theme.dark
          return (
            <span
              key={`${t.side}:${t.loc}`}
              className="tv-count"
              style={{ ...pct(at.x, at.y), color: look.text, zIndex: 45 } as CSSProperties}
              aria-hidden
            >
              {t.n}
            </span>
          )
        })}
    </>
  )
}

/** Shown over the board when a game or the whole match is over. */
function EndCard({
  match,
  me,
  names,
  hotseat,
  onNext,
  onRematch,
  onLeave,
}: {
  match: TavlaMatch
  me: string
  names: Record<string, string>
  hotseat?: boolean
  onNext: () => void
  onRematch?: () => void
  onLeave?: () => void
}) {
  const done = match.status === 'done'
  const g = match.between
  const winner = done ? match.winner! : g!.winner
  const won = !hotseat && winner === me
  const [w, b] = [match.sides.w, match.sides.b ?? '']
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/35 p-4 backdrop-blur-[1px]">
      <div className="pop-in w-full max-w-xs rounded-xl bg-surface p-5 text-center shadow-xl">
        <Trophy className="mx-auto size-8 text-doing" aria-hidden />
        <p className="mt-2 font-display text-2xl font-semibold">
          {done
            ? match.resignedBy
              ? `${names[match.resignedBy]} pes etti`
              : won
                ? 'Maçı kazandın!'
                : `${names[winner]} maçı kazandı`
            : won
              ? 'Bu oyun senin'
              : `${names[winner]} oyunu aldı`}
        </p>
        {g && !match.resignedBy && <p className="mt-1 text-sm text-muted">{g.mars ? 'Mars! 2 puan' : '1 puan'}</p>}
        {match.target > 1 && (
          <p className="mt-3 font-display text-xl font-semibold tabular-nums">
            {names[w]} {match.score[w] ?? 0} – {match.score[b] ?? 0} {names[b]}
          </p>
        )}
        <div className="mt-4 flex flex-col gap-2">
          {!done && (
            <button onClick={onNext} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink">
              Sonraki oyun
            </button>
          )}
          {done && onRematch && (
            <button onClick={onRematch} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink">
              Rövanş iste
            </button>
          )}
          {done && onLeave && (
            <button onClick={onLeave} className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-sunken">
              Masadan kalk
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
