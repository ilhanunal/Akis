// Where everything sits on the board, in board units: the board is 1000 × 800. Each player sees their
// own home at the bottom right, so positions depend on who is looking.
import type { Board, Loc, Side } from '../../../lib/games/tavla'

export const W = 1000
export const H = 800
export const FRAME = 30
export const PW = 66 // point width
export const LEFT = FRAME
export const BAR_X = LEFT + 6 * PW // 426
export const BAR_W = 64
export const RIGHT = BAR_X + BAR_W // 490
export const FIELD_END = RIGHT + 6 * PW // 886
export const TRAY_X = FIELD_END + 18 // 904
export const TRAY_W = 66
export const TOP = FRAME
export const BOTTOM = H - FRAME
export const MID = H / 2
export const D = 60 // checker diameter
export const POINT_H = 300
export const STACK_MAX = 330
export const SLICE = 15 // a borne-off checker seen edge on
/** How far a checker's side shows below its face. */
export const LIFT = 6

/** The point index as the viewer counts it: 0 is their 1-point at the bottom right. */
export const view = (i: number, me: Side) => (me === 'w' ? i : 23 - i)
export const unview = (v: number, me: Side) => (me === 'w' ? v : 23 - v)

/** Column 0–11 from the left, and whether the point hangs from the top. */
export function column(v: number) {
  if (v < 12) return { col: 11 - v, top: false }
  return { col: v - 12, top: true }
}

export const colX = (col: number) => (col < 6 ? LEFT + (col + 0.5) * PW : RIGHT + (col - 6 + 0.5) * PW)

const step = (n: number) => (n <= 5 ? D : (STACK_MAX - D) / (n - 1))

export interface Spot {
  x: number
  y: number
  slice?: boolean
}

/** The centre of the `k`-th checker (0 = first laid down) of `n` at a place, as `me` sees it. */
export function spot(loc: Loc, side: Side, k: number, n: number, me: Side): Spot {
  if (loc === 'off') {
    const mine = side === me
    return { x: TRAY_X + TRAY_W / 2, y: mine ? BOTTOM - 12 - k * (SLICE + 2) : TOP + 12 + k * (SLICE + 2), slice: true }
  }
  if (loc === 'bar') {
    // Your checkers wait on the bar beside the side they come in from, the top; the other's below.
    const mine = side === me
    const s = Math.min(D, 150 / Math.max(1, n - 1))
    return { x: BAR_X + BAR_W / 2, y: mine ? MID - 55 - k * s : MID + 55 + k * s }
  }
  const { col, top } = column(view(loc, me))
  const x = colX(col)
  const off = D / 2 + k * step(n)
  // The face sits a little above the board; its edge shows beneath it.
  return { x, y: top ? TOP + off - 1 : BOTTOM - off - LIFT }
}

/** Where a checker would land if it were added to a place: for highlighting targets. */
export function landing(b: Board, loc: Loc, side: Side, me: Side): Spot {
  if (loc === 'off') return spot('off', side, b.off[side], b.off[side] + 1, me)
  if (loc === 'bar') return spot('bar', side, b.bar[side], b.bar[side] + 1, me)
  const n = Math.abs(b.points[loc])
  const ours = side === 'w' ? b.points[loc] > 0 : b.points[loc] < 0
  // Landing on a lone opposing checker takes its place.
  const k = ours ? n : 0
  return spot(loc, side, k, Math.max(k + 1, 1), me)
}

/** The place under a point on the board, for taps and drops. */
export function locate(x: number, y: number, me: Side): Loc | null {
  if (x >= FIELD_END - 4 && x <= W - 4) return 'off'
  if (x >= BAR_X && x < RIGHT) return 'bar'
  let col: number
  if (x >= LEFT && x < BAR_X) col = Math.floor((x - LEFT) / PW)
  else if (x >= RIGHT && x < FIELD_END) col = 6 + Math.floor((x - RIGHT) / PW)
  else return null
  if (y < TOP - 10 || y > BOTTOM + 10) return null
  const top = y < MID
  const v = top ? col + 12 : 11 - col
  return unview(v, me)
}
