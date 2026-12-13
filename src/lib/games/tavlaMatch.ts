// One match of tavla between the two of you, as it is stored and shared: an `items` row of kind 'tavla'
// in the shared workspace. Only the player whose turn it is writes, so the two screens never fight.
import { uid } from '../id'
import {
  applyMoves,
  finished,
  gameValue,
  openingRoll,
  other,
  rollDice,
  startBoard,
  type Board,
  type Move,
  type Side,
} from './tavla'

export interface TavlaGame {
  /** Person id of the winner. */
  winner: string
  points: number
  mars: boolean
}

export interface TavlaMatch {
  id: string
  game: 'tavla'
  status: 'waiting' | 'playing' | 'done'
  /** Who opened the table and waited for the other. */
  host: string
  guest?: string
  /** Person id per colour: the host plays light, the guest dark. */
  sides: { w: string; b?: string }
  /** Points needed to win the match: 1, 3 or 5. A game is worth 1, a mars 2. */
  target: number
  score: Record<string, number>
  /** The position at the start of the current turn. */
  board: Board
  turn?: Side
  /** The throw of the current turn; missing until the player throws. */
  dice?: number[]
  /** Counts throws, so both screens know when there is a new one to animate. */
  roll: number
  /** When the last throw was made, so a screen opened right after it still shows the dice rolling. */
  rolledAt?: string
  /** The opening throw, one die each, shown while the first turn is played. */
  opening?: { w: number; b: number }
  /** The turn just played, so the other screen can play it out checker by checker. */
  last?: { side: Side; dice: number[]; moves: Move[]; before: Board }
  /** Counts finished turns. */
  seq: number
  games: TavlaGame[]
  /** Between two games of a match: the one that just ended. */
  between?: TavlaGame
  winner?: string
  resignedBy?: string
  createdAt: string
  startedAt?: string
  finishedAt?: string
}

export const TARGETS = [
  { value: 1, label: 'Tek oyun' },
  { value: 3, label: "3'te biter" },
  { value: 5, label: "5'te biter" },
] as const

export const targetLabel = (n: number) => TARGETS.find((t) => t.value === n)?.label ?? `${n}'te biter`

/** A lobby waits this long for the other to sit down; after that it is quietly cleared. */
export const LOBBY_TTL_MS = 12 * 3600_000

export const sideOf = (m: TavlaMatch, person: string): Side | undefined =>
  m.sides.w === person ? 'w' : m.sides.b === person ? 'b' : undefined

export const personAt = (m: TavlaMatch, side: Side) => (side === 'w' ? m.sides.w : m.sides.b)

export function newLobby(host: string, target: number): TavlaMatch {
  return {
    id: `tavla-${uid()}`,
    game: 'tavla',
    status: 'waiting',
    host,
    sides: { w: host },
    target,
    score: { [host]: 0 },
    board: startBoard(),
    roll: 0,
    seq: 0,
    games: [],
    createdAt: new Date().toISOString(),
  }
}

/** A fresh game: the opening throw decides who starts, and the starter plays those two dice. */
function opening(m: TavlaMatch): TavlaMatch {
  const o = openingRoll()
  const turn: Side = o.w > o.b ? 'w' : 'b'
  return {
    ...m,
    board: startBoard(),
    turn,
    dice: turn === 'w' ? [o.w, o.b] : [o.b, o.w],
    opening: o,
    roll: m.roll + 1,
    rolledAt: new Date().toISOString(),
    last: undefined,
    between: undefined,
  }
}

export function join(m: TavlaMatch, guest: string): TavlaMatch {
  return opening({
    ...m,
    status: 'playing',
    guest,
    sides: { ...m.sides, b: guest },
    score: { ...m.score, [guest]: 0 },
    startedAt: new Date().toISOString(),
  })
}

export const throwDice = (m: TavlaMatch): TavlaMatch => ({
  ...m,
  dice: rollDice(),
  roll: m.roll + 1,
  rolledAt: new Date().toISOString(),
  opening: undefined,
})

/** Ends the turn with the moves played; finishes the game, and the match, when the last checker is off. */
export function commitTurn(m: TavlaMatch, moves: Move[]): TavlaMatch {
  const side = m.turn!
  const board = applyMoves(m.board, side, moves)
  const next: TavlaMatch = {
    ...m,
    board,
    last: { side, dice: m.dice ?? [], moves, before: m.board },
    seq: m.seq + 1,
    dice: undefined,
    opening: undefined,
    turn: other(side),
  }
  if (!finished(board, side)) return next

  const winner = personAt(m, side)!
  const points = gameValue(board, side)
  const result: TavlaGame = { winner, points, mars: points > 1 }
  const score = { ...m.score, [winner]: (m.score[winner] ?? 0) + points }
  const games = [...m.games, result]
  if (score[winner] >= m.target)
    return { ...next, turn: undefined, score, games, status: 'done', winner, between: result, finishedAt: new Date().toISOString() }
  return { ...next, turn: undefined, score, games, between: result }
}

export const nextGame = (m: TavlaMatch) => opening(m)

/** Leaving a match hands it to the other. */
export function resign(m: TavlaMatch, by: string): TavlaMatch {
  const winner = m.sides.w === by ? m.sides.b! : m.sides.w
  return {
    ...m,
    status: 'done',
    winner,
    resignedBy: by,
    turn: undefined,
    dice: undefined,
    finishedAt: new Date().toISOString(),
  }
}
