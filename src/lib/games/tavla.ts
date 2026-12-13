// Tavla (backgammon) rules: the position, legal moves, and the end of a game. Plain data, no UI.
//
// The board is seen from the light player's ("w") side: point index 0 is their 1-point, 23 their
// 24-point. Light moves from 23 down to 0 and bears off below 0; dark ("b") moves from 0 up to 23 and
// bears off above 23. Light's home is 0–5, dark's 18–23.

export type Side = 'w' | 'b'
export type Loc = number | 'bar' | 'off'

export interface Board {
  /** Checkers on each point: positive for light, negative for dark. */
  points: number[]
  bar: Record<Side, number>
  off: Record<Side, number>
}

export interface Move {
  from: number | 'bar'
  to: number | 'off'
  die: number
  /** A lone opposing checker was hit and sent to the bar. */
  hit?: boolean
}

export const CHECKERS = 15
export const other = (s: Side): Side => (s === 'w' ? 'b' : 'w')

export function startBoard(): Board {
  const points = Array(24).fill(0)
  points[23] = 2
  points[12] = 5
  points[7] = 3
  points[5] = 5
  points[0] = -2
  points[11] = -5
  points[16] = -3
  points[18] = -5
  return { points, bar: { w: 0, b: 0 }, off: { w: 0, b: 0 } }
}

export const cloneBoard = (b: Board): Board => ({ points: [...b.points], bar: { ...b.bar }, off: { ...b.off } })

/** How many of `side`'s checkers stand on point `i`. */
export const own = (b: Board, side: Side, i: number) => (side === 'w' ? Math.max(0, b.points[i]) : Math.max(0, -b.points[i]))
const foes = (b: Board, side: Side, i: number) => own(b, other(side), i)

/** Checkers of `side` at a place: a point, the bar or borne off. */
export function countAt(b: Board, side: Side, loc: Loc) {
  if (loc === 'bar') return b.bar[side]
  if (loc === 'off') return b.off[side]
  return own(b, side, loc)
}

/** The point a checker on the bar enters at with `die`. */
const entry = (side: Side, die: number) => (side === 'w' ? 24 - die : die - 1)
/** How far a checker on point `i` still has to go to bear off. */
const pips = (side: Side, i: number) => (side === 'w' ? i + 1 : 24 - i)

function allHome(b: Board, side: Side) {
  if (b.bar[side]) return false
  for (let i = 0; i < 24; i++) {
    if (own(b, side, i) && pips(side, i) > 6) return false
  }
  return true
}

/** Total distance `side` still has to travel: the usual race count. */
export function pipCount(b: Board, side: Side) {
  let n = b.bar[side] * 25
  for (let i = 0; i < 24; i++) n += own(b, side, i) * pips(side, i)
  return n
}

/** Every single move `side` could make with one die, ignoring what the other die allows. */
function singleMoves(b: Board, side: Side, die: number): Move[] {
  const open = (i: number) => foes(b, side, i) <= 1
  if (b.bar[side]) {
    const to = entry(side, die)
    return open(to) ? [{ from: 'bar', to, die, hit: foes(b, side, to) === 1 }] : []
  }
  const out: Move[] = []
  const home = allHome(b, side)
  for (let i = 0; i < 24; i++) {
    if (!own(b, side, i)) continue
    const to = side === 'w' ? i - die : i + die
    if (to >= 0 && to < 24) {
      if (open(to)) out.push({ from: i, to, die, hit: foes(b, side, to) === 1 })
      continue
    }
    if (!home) continue
    const need = pips(side, i)
    // An exact throw bears off; a higher one only from the point farthest from home.
    if (die === need) out.push({ from: i, to: 'off', die })
    else if (die > need) {
      let farther = false
      for (let j = 0; j < 24; j++) if (own(b, side, j) && pips(side, j) > need) farther = true
      if (!farther) out.push({ from: i, to: 'off', die })
    }
  }
  return out
}

export function applyMove(b: Board, side: Side, m: Move): Board {
  const n = cloneBoard(b)
  const sign = side === 'w' ? 1 : -1
  if (m.from === 'bar') n.bar[side]--
  else n.points[m.from] -= sign
  if (m.to === 'off') n.off[side]++
  else {
    if (foes(n, side, m.to) === 1) {
      n.points[m.to] = 0
      n.bar[other(side)]++
    }
    n.points[m.to] += sign
  }
  return n
}

export const applyMoves = (b: Board, side: Side, moves: Move[]) => moves.reduce((acc, m) => applyMove(acc, side, m), b)

/** The dice of a throw as moves to make: a double is played four times. */
export const diceToPlay = (dice: number[]) => (dice.length === 2 && dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [...dice])

const removeOne = (list: number[], v: number) => {
  const i = list.indexOf(v)
  return i < 0 ? list : [...list.slice(0, i), ...list.slice(i + 1)]
}

/** The most dice that can still be played from here, at most `cap`. */
function maxPlayable(b: Board, side: Side, dice: number[], cap = dice.length): number {
  if (!dice.length || b.off[side] === CHECKERS) return 0
  let best = 0
  for (const d of new Set(dice)) {
    for (const m of singleMoves(b, side, d)) {
      const n = 1 + maxPlayable(applyMove(b, side, m), side, removeOne(dice, d), cap - 1)
      if (n > best) best = n
      if (best >= cap) return best
    }
  }
  return best
}

/**
 * The moves allowed now with the dice still to play. The rules ask for as many dice as possible to be
 * used, and, when only one of two different dice can be played, the larger one.
 */
export function legalMoves(b: Board, side: Side, dice: number[]): Move[] {
  if (!dice.length) return []
  const goal = maxPlayable(b, side, dice)
  if (!goal) return []
  let moves: Move[] = []
  for (const d of new Set(dice)) {
    for (const m of singleMoves(b, side, d)) {
      if (1 + maxPlayable(applyMove(b, side, m), side, removeOne(dice, d), goal - 1) === goal) moves.push(m)
    }
  }
  if (goal === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const high = Math.max(...dice)
    if (moves.some((m) => m.die === high)) moves = moves.filter((m) => m.die === high)
  }
  return moves
}

/** Dice left after the moves made so far this turn. */
export const diceLeft = (dice: number[], moves: Move[]) => moves.reduce((acc, m) => removeOne(acc, m.die), diceToPlay(dice))

export const sameMove = (a: Move, b: Move) => a.from === b.from && a.to === b.to && a.die === b.die

/** Points for winning: 2 (mars) when the loser hasn't borne off a single checker, otherwise 1. */
export function gameValue(b: Board, winner: Side) {
  return b.off[other(winner)] === 0 ? 2 : 1
}

export const finished = (b: Board, side: Side) => b.off[side] === CHECKERS

/** A fair die, from the browser's cryptographic random source. */
export function rollDie() {
  const buf = new Uint32Array(1)
  // Rejection sampling keeps all six faces exactly equally likely.
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0] < 4294967292) return (buf[0] % 6) + 1
  }
}

export const rollDice = () => [rollDie(), rollDie()]

/** The opening throw: one die each, thrown again on a tie; the higher starts and plays both. */
export function openingRoll() {
  for (;;) {
    const w = rollDie()
    const b = rollDie()
    if (w !== b) return { w, b }
  }
}
