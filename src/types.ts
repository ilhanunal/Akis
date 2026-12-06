export type Status = 'todo' | 'doing' | 'done'
export type Priority = 'düşük' | 'orta' | 'yüksek'

export interface Subtask {
  id: string
  title: string
  done: boolean
}

export type Repeat = 'daily' | 'weekdays' | 'weekly' | 'monthly'

export interface Task {
  id: string
  title: string
  description: string
  status: Status
  order: number
  priority: Priority
  tags: string[]
  dueDate?: string // YYYY-MM-DD
  pageId?: string
  subtasks: Subtask[]
  createdAt: string
  completedAt?: string
  /** Images from the library (ImageAsset ids); the first one is the card's cover on the board. */
  images?: string[]
  /** Comes back when finished: a copy with the next date is added. */
  repeat?: Repeat
  /** The copy made when this one was finished, so finishing it again doesn't make another. */
  nextId?: string
}

export interface Page {
  id: string
  title: string
  icon: string
  parentId?: string
  // BlockNote document JSON; kept untyped so the store doesn't depend on the editor's schema types
  content: unknown[]
  favorite: boolean
  /** Cover image (ImageAsset id) and its vertical focus in percent, 50 = centred. */
  cover?: string
  coverY?: number
  /** Set while the page is in the trash; a page and the subpages trashed with it share the value. */
  trashedAt?: string
  createdAt: string
  updatedAt: string
}

export interface Habit {
  id: string
  name: string
  icon: string
  color: string
  /** Days a week to do it, on any days. Ignored when `days` is set. */
  targetPerWeek: number
  /** Fixed weekdays (Monday 1 … Sunday 7); only these days can be ticked. */
  days?: number[]
  log: Record<string, boolean>
  createdAt: string
}

/** A message between the two people. Only the current day's are kept; older ones are deleted. */
/** One finished round of a game, shared so both of you can compare times. */
export interface GameResult {
  id: string
  game: 'bes-harf'
  /** The word to find, lower case. */
  word: string
  /** Person id of the player. */
  by: string
  /** Time spent with the game on screen, in milliseconds. */
  ms: number
  guesses: number
  won: boolean
  finishedAt: string
  /** The day whose word this was ("2026-12-07"); missing on games from before there was a word a day. */
  day?: string
  /** The guesses, upper case, so the other can see the pattern of colours. */
  rows?: string[]
}

export interface Message {
  id: string
  text: string
  /** Person id of the author. */
  by: string
  createdAt: string
  /** Storage path of an attached photo, deleted together with the message. */
  image?: string
}

/** One person's answer to the question of the day. */
export interface Answer {
  id: string
  date: string // YYYY-MM-DD
  by: string
  text: string
  createdAt: string
}

/** A day that matters to both, such as an anniversary: the sky celebrates it. */
export interface SpecialDay {
  id: string
  title: string
  date: string // YYYY-MM-DD; with `yearly`, only month and day count after the first year
  yearly: boolean
  by: string
  createdAt: string
}

/** An uploaded image. In cloud mode the file lives in Storage under `path`; locally it is a data URL. */
export interface ImageAsset {
  id: string
  name: string
  path?: string
  data?: string
  width: number
  height: number
  size: number
  createdAt: string
}

export interface ActivityEvent {
  id: string
  type: 'task_done' | 'habit_done'
  date: string // YYYY-MM-DD
  refId: string
}

export const STATUSES: Status[] = ['todo', 'doing', 'done']

export const STATUS_LABEL: Record<Status, string> = {
  todo: 'Yapılacak',
  doing: 'Devam ediyor',
  done: 'Tamamlandı',
}

export const PRIORITIES: Priority[] = ['yüksek', 'orta', 'düşük']

export const PRIORITY_LABEL: Record<Priority, string> = {
  yüksek: 'Yüksek',
  orta: 'Orta',
  düşük: 'Düşük',
}
