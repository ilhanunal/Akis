import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, Dices, Palette, X } from 'lucide-react'
import { SHARED, cloudEnabled } from '../../../lib/cloud/config'
import { removeRow, saveRow } from '../../../lib/cloud/global'
import { notify, type TavlaNotice } from '../../../lib/cloud/push'
import { LOBBY_TTL_MS, TARGETS, join, newLobby, sideOf, targetLabel, type TavlaMatch } from '../../../lib/games/tavlaMatch'
import { tavlaTheme } from '../../../lib/games/tavlaThemes'
import { useGlobal, useTavlaMatches } from '../../../store/global'
import { useSettings } from '../../../store/settings'
import { BoardArt } from './BoardArt'
import { Table } from './Table'
import { TavlaHistory } from './TavlaHistory'
import { useTableChannel } from './useTableChannel'

export interface TavlaPlayer {
  id: string
  name: string
  color: string
  /** The name with the dative suffix: "Sedef'e". */
  to: string
}

const LEFT_KEY = 'akis-tavla-left'
const RECALL_MS = 30_000

/** Finished tables you have already stood up from, so they stop showing. */
function leftTables(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LEFT_KEY) ?? '[]')
  } catch {
    return []
  }
}

const expired = (m: TavlaMatch) => m.status === 'waiting' && Date.now() - Date.parse(m.createdAt) > LOBBY_TTL_MS

/** Tavla against each other: open a table and wait, sit down at the other's, play, and the history. */
export function TavlaView({ me, other: them }: { me: TavlaPlayer; other?: TavlaPlayer }) {
  const matches = useTavlaMatches()
  const ready = useGlobal((s) => s.ready)
  const themeId = useSettings((s) => s.tavlaTheme)
  const sound = useSettings((s) => s.tavlaSound)
  const setSound = useSettings((s) => s.setTavlaSound)
  const [left, setLeft] = useState(leftTables)
  const [target, setTarget] = useState(3)

  const names = useMemo(() => ({ [me.id]: me.name, ...(them ? { [them.id]: them.name } : {}) }), [me, them])
  const colors = useMemo(() => ({ [me.id]: me.color, ...(them ? { [them.id]: them.color } : {}) }), [me, them])

  // The table that matters now: a game in progress, then a lobby, then a match that just ended.
  const mineToo = (m: TavlaMatch) => m.host === me.id || m.guest === me.id
  const newest = [...matches].reverse()
  const playing = newest.find((m) => m.status === 'playing' && mineToo(m))
  const myLobby = newest.find((m) => m.status === 'waiting' && m.host === me.id && !expired(m))
  const theirLobby = newest.find((m) => m.status === 'waiting' && m.host !== me.id && !expired(m))
  const justDone = newest.find(
    (m) => m.status === 'done' && mineToo(m) && !left.includes(m.id) && Date.now() - Date.parse(m.finishedAt ?? m.createdAt) < 6 * 3600_000,
  )
  const current = playing ?? myLobby ?? theirLobby ?? justDone
  const { here, live, send } = useTableChannel(current?.id, me.id)
  const otherHere = them ? here[them.id] : undefined

  const tell = useCallback((what: TavlaNotice, text?: string) => void notify({ type: 'tavla', what, text }), [])

  // Lobbies nobody came to are cleared after a while.
  useEffect(() => {
    for (const m of matches) if (m.host === me.id && expired(m)) void removeRow(m.id)
  }, [matches, me.id])

  const sitDown = useCallback(
    async (m: TavlaMatch) => {
      const ok = await saveRow(SHARED, 'tavla', join(m, me.id))
      if (ok && !here[m.host]) tell('join')
    },
    [me.id, here, tell],
  )

  // Both opened a table at the same moment: the later one gives way and sits at the earlier.
  const resolving = useRef(false)
  useEffect(() => {
    if (!myLobby || !theirLobby || resolving.current) return
    if (myLobby.createdAt < theirLobby.createdAt) return
    resolving.current = true
    void removeRow(myLobby.id)
      .then(() => sitDown(theirLobby))
      .finally(() => (resolving.current = false))
  }, [myLobby, theirLobby, sitDown])

  const lastCall = useRef(0)
  const open = async (t: number) => {
    if (theirLobby) return sitDown(theirLobby)
    const lobby = newLobby(me.id, t)
    const ok = await saveRow(SHARED, 'tavla', lobby)
    if (ok) {
      lastCall.current = Date.now()
      tell('invite', targetLabel(t))
    }
  }

  const save = useCallback(
    (next: TavlaMatch) => {
      const before = matches.find((m) => m.id === next.id)
      void saveRow(SHARED, 'tavla', next).then((ok) => {
        if (!ok || !them || here[them.id]) return
        const theirSide = sideOf(next, them.id)
        if (next.status === 'done' && before?.status !== 'done') {
          const [w, b] = [next.sides.w, next.sides.b ?? '']
          tell('end', next.resignedBy ? `${me.name} pes etti.` : `${names[w]} ${next.score[w] ?? 0} – ${next.score[b] ?? 0} ${names[b]}`)
        } else if (next.turn && next.turn === theirSide && (before?.turn !== theirSide || before?.seq !== next.seq)) tell('turn')
      })
    },
    [matches, them, here, tell, me.name, names],
  )

  const standUp = (id: string) => {
    const next = [...leftTables(), id].slice(-50)
    localStorage.setItem(LEFT_KEY, JSON.stringify(next))
    setLeft(next)
  }

  const finished = useMemo(() => matches.filter((m) => m.status === 'done'), [matches])

  if (!cloudEnabled || !them)
    return (
      <p className="rounded-lg border border-dashed border-line p-6 text-center text-muted">
        Tavla ikinizin arasında, çevrimiçi oynanır. Giriş yapınca burada açılır.
      </p>
    )
  if (!ready) return <p className="text-muted">Yükleniyor…</p>

  const theme = tavlaTheme(themeId)
  return (
    <div className="space-y-8">
      {current?.status === 'playing' || (current?.status === 'done' && current === justDone) ? (
        <div className="max-md:-mx-2">
          <Table
            key={current.id}
            match={current}
            me={me.id}
            names={names}
            colors={colors}
            themeId={themeId}
            sound={sound}
            onSound={setSound}
            onSave={save}
            live={live}
            onLive={send}
            otherHere={otherHere}
            onRematch={() => {
              standUp(current.id)
              void open(current.target)
            }}
            onLeave={() => standUp(current.id)}
          />
        </div>
      ) : current?.status === 'waiting' && current.host === me.id ? (
        <Lobby theme={theme}>
          <p className="font-display text-2xl font-semibold">{them.name} bekleniyor</p>
          <p className="mt-1 text-sm text-white/75">
            {targetLabel(current.target)} · {otherHere ? `${them.name} şu an burada, masaya oturmak üzere.` : `${them.to} bildirim gönderildi.`}
          </p>
          <span className="tv-wait mt-4" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => {
                if (Date.now() - lastCall.current < RECALL_MS) return
                lastCall.current = Date.now()
                tell('invite', targetLabel(current.target))
              }}
              className="flex items-center gap-1.5 rounded-lg bg-white/90 px-3 py-2 text-sm font-medium text-black hover:bg-white"
            >
              <BellRing className="size-4" /> Tekrar çağır
            </button>
            <button
              onClick={() => void removeRow(current.id)}
              className="flex items-center gap-1.5 rounded-lg bg-black/30 px-3 py-2 text-sm text-white hover:bg-black/45"
            >
              <X className="size-4" /> Vazgeç
            </button>
          </div>
        </Lobby>
      ) : current?.status === 'waiting' ? (
        <Lobby theme={theme}>
          <p className="font-display text-2xl font-semibold">{them.name} seni tavlaya çağırıyor</p>
          <p className="mt-1 text-sm text-white/75">{targetLabel(current.target)} · masa hazır, zarlar seni bekliyor.</p>
          <button
            onClick={() => void sitDown(current)}
            className="mt-5 flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-black shadow-lg hover:bg-white/90"
          >
            <Dices className="size-5" /> Masaya otur
          </button>
        </Lobby>
      ) : (
        <Lobby theme={theme}>
          <p className="font-display text-2xl font-semibold">Bir el tavla?</p>
          <p className="mt-1 text-sm text-white/75">Masayı aç, {them.to} haber gitsin. O gelince zarlar atılır.</p>
          <div role="radiogroup" aria-label="Maç uzunluğu" className="mt-4 inline-flex rounded-full bg-black/30 p-1 text-sm">
            {TARGETS.map((t) => (
              <button
                key={t.value}
                role="radio"
                aria-checked={target === t.value}
                onClick={() => setTarget(t.value)}
                className={`rounded-full px-3 py-1.5 ${target === t.value ? 'bg-white font-medium text-black' : 'text-white/85'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => void open(target)}
            className="mt-4 flex items-center gap-2 rounded-full bg-white px-7 py-3 font-semibold text-black shadow-lg hover:bg-white/90"
          >
            <Dices className="size-5" /> Oyna
          </button>
          <p className="mt-3 text-xs text-white/65">Bir oyun 1 puan, mars 2 puan.</p>
        </Lobby>
      )}

      <div className="flex justify-end">
        <Link to="/ayarlar/tavla" className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted hover:bg-sunken hover:text-ink">
          <Palette className="size-4" /> Masa: {theme.name}
        </Link>
      </div>

      <TavlaHistory matches={finished} me={me} other={them} />
    </div>
  )
}

/** The empty table, dimmed, with what to do on top of it. */
function Lobby({ theme, children }: { theme: ReturnType<typeof tavlaTheme>; children: React.ReactNode }) {
  return (
    <div className="relative aspect-[5/4] w-full overflow-hidden rounded-[2.2%] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.55)] max-md:-mx-2 max-md:w-[calc(100%+1rem)]">
      <BoardArt theme={theme} />
      <div className="absolute inset-0 grid place-items-center bg-black/45 p-6 text-center text-white">
        <div className="pop-in flex flex-col items-center">{children}</div>
      </div>
    </div>
  )
}
