// The 30 checkers as separate things with names, so each one can be followed as it moves: the rules
// only know counts per point, the screen needs to know which checker went where.
import { countAt, type Board, type Loc, type Side } from '../../../lib/games/tavla'

export interface Piece {
  id: string
  side: Side
  loc: Loc
  /** Order in its stack: 0 was laid down first. */
  k: number
}

const LOCS: Loc[] = [...Array.from({ length: 24 }, (_, i) => i), 'bar', 'off']
const key = (l: Loc) => String(l)

export function buildPieces(b: Board): Piece[] {
  const out: Piece[] = []
  for (const side of ['w', 'b'] as Side[]) {
    let n = 0
    for (const loc of LOCS) {
      const c = countAt(b, side, loc)
      for (let k = 0; k < c; k++) out.push({ id: `${side}${n++}`, side, loc, k })
    }
  }
  return out
}

/** How far along its way a checker is, from the bar (start) to borne off (end). */
function progress(side: Side, loc: Loc) {
  if (loc === 'bar') return 0
  if (loc === 'off') return 26
  return side === 'w' ? 24 - loc : loc + 1
}

/**
 * Moves the fewest checkers needed to show board `b`: the top checkers of stacks that have too many go
 * to places that have too few. Returns the same array when nothing changes.
 */
export function reconcile(pieces: Piece[], b: Board): Piece[] {
  let changed = false
  const out = pieces.map((p) => ({ ...p }))
  for (const side of ['w', 'b'] as Side[]) {
    const groups = new Map<string, Piece[]>()
    for (const p of out) if (p.side === side) (groups.get(key(p.loc)) ?? groups.set(key(p.loc), []).get(key(p.loc))!).push(p)
    const movers: Piece[] = []
    const holes: Loc[] = []
    for (const loc of LOCS) {
      const have = (groups.get(key(loc)) ?? []).sort((a, c) => a.k - c.k)
      const want = countAt(b, side, loc)
      if (have.length > want) movers.push(...have.slice(want).reverse())
      for (let i = have.length; i < want; i++) holes.push(loc)
    }
    if (!movers.length || movers.length !== holes.length) continue
    changed = true
    // Pair the checker farthest behind with the place farthest behind, and so on.
    movers.sort((a, c) => progress(side, a.loc) - progress(side, c.loc))
    holes.sort((a, c) => progress(side, a) - progress(side, c))
    movers.forEach((p, i) => {
      p.loc = holes[i]
      p.k = 1000 + i
    })
  }
  if (!changed) return pieces
  // Number each stack again: checkers already there keep their order, arrivals go on top.
  const stacks = new Map<string, Piece[]>()
  for (const p of out) {
    const k = `${p.side}:${key(p.loc)}`
    ;(stacks.get(k) ?? stacks.set(k, []).get(k)!).push(p)
  }
  for (const s of stacks.values()) s.sort((a, c) => a.k - c.k).forEach((p, i) => (p.k = i))
  return out
}

/** The checker on top of a stack, the one that moves next. */
export const topPiece = (pieces: Piece[], side: Side, loc: Loc) =>
  pieces.filter((p) => p.side === side && p.loc === loc).sort((a, c) => c.k - a.k)[0]
