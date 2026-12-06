import { lazy, Suspense, useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays } from 'date-fns'
import { Check, Snowflake } from 'lucide-react'
import { CONSTELLATIONS, type Constellation } from '../../lib/constellations'
import { finishDate, type SkyState } from '../../lib/sky'
import { dayKey, fmt } from '../../lib/dates'
import { PEOPLE } from '../../lib/cloud/config'
import { NightSky, SkyExplorer } from './NightSky'
import { useTodaySpecial } from '../../store/global'
import { specialLabel } from '../../lib/specialDays'
import { webglAvailable } from '../beach/support'

// The 3D beach is heavy (three.js), so it loads only on the Stars page and only where WebGL works;
// elsewhere the flat sky stands in.
const BeachPreview = lazy(() => import('../beach/Beach').then((m) => ({ default: m.BeachPreview })))
const BeachExplorer = lazy(() => import('../beach/Beach').then((m) => ({ default: m.BeachExplorer })))
let canBeach: boolean | undefined
const beachOk = () => (canBeach ??= webglAvailable())

const gun = (n: number) => `${n} gün`

/** The big sky with what it means in words: which constellation, how far, how long it takes. */
export function SkyHero({ sky }: { sky: SkyState }) {
  const total = sky.current.stars.length
  const left = total - sky.lit
  const [exploring, setExploring] = useState(false)
  const close = useCallback(() => setExploring(false), [])
  const todaySpecial = useTodaySpecial()
  const special = todaySpecial ? specialLabel(todaySpecial) : undefined
  const subtitle = `${sky.current.latin}${sky.round > 1 ? ` · ${sky.round}. tur` : ''}`
  const flat = (
    <NightSky
      constellation={sky.current}
      lit={sky.lit}
      litToday={sky.litToday}
      special={special}
      onExpand={() => setExploring(true)}
      className="aspect-[4/5] w-full sm:aspect-[16/9]"
    />
  )
  return (
    <div className="overflow-hidden rounded-lg">
      {beachOk() ? (
        <Suspense fallback={flat}>
          <BeachPreview sky={sky} special={special} onOpen={() => setExploring(true)} className="aspect-[4/5] w-full sm:aspect-[16/9]" fallback={flat} />
        </Suspense>
      ) : (
        flat
      )}
      {exploring &&
        (beachOk() ? (
          <Suspense fallback={null}>
            <BeachExplorer sky={sky} special={special} onClose={close} />
          </Suspense>
        ) : (
          <SkyExplorer constellation={sky.current} lit={sky.lit} litToday={sky.litToday} special={special} subtitle={subtitle} onClose={close} />
        ))}
      <div className="bg-[#0B0F21] px-5 pb-5 pt-1 text-[#E9ECF5]">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <p className="label !text-[#C9B27E]">
              {sky.current.latin}
              {sky.round > 1 && ` · ${sky.round}. tur`}
            </p>
            <h2 className="font-display text-3xl">{sky.current.name}</h2>
          </div>
          <p className="font-display text-3xl tabular-nums">
            {sky.lit} <span className="text-[#9AA5C4]">/ {total} yıldız</span>
          </p>
        </div>
        <div className="mt-3 h-[3px] bg-white/10">
          <div className="h-full bg-[#E9D29C] transition-[width] duration-700" style={{ width: `${(sky.lit / total) * 100}%` }} />
        </div>
        <p className="mt-3 text-sm text-[#C4CBE0]">
          Bu takımyıldızı <strong className="font-semibold text-white">{gun(total)}</strong> süren bir seri ister.{' '}
          {left === 0
            ? 'Tamamlandı.'
            : `${gun(left)} kaldı; hiç ara vermezseniz ${fmt(finishDate(sky), 'd MMMM')} günü tamamlanır.`}
        </p>
        <p className="mt-2 text-sm text-[#9AA5C4]">{sky.current.note}</p>
      </div>
    </div>
  )
}

/** Streak, best streak, the freeze in hand and how many constellations are done. */
export function SkyStats({ sky }: { sky: SkyState }) {
  const items = [
    { value: gun(sky.streak), label: 'Ortak seri' },
    { value: gun(sky.best), label: 'En uzun seri' },
    { value: String(sky.completed.length), label: 'Tamamlanan takımyıldızı' },
  ]
  return (
    <div className="grid grid-cols-2 border-y border-line sm:grid-cols-4 sm:divide-x sm:divide-line">
      {items.map((i) => (
        <div key={i.label} className="px-4 py-4 first:pl-0">
          <p className="font-display text-2xl tabular-nums">{i.value}</p>
          <p className="label mt-0.5">{i.label}</p>
        </div>
      ))}
      <div className="px-4 py-4">
        <p className={`flex items-center gap-1.5 font-display text-2xl ${sky.freeze ? 'text-[color:var(--frost)]' : 'text-faint'}`}>
          <Snowflake className="size-5" /> {sky.freeze ? '1' : '0'}
        </p>
        <p className="label mt-0.5">Dondurma hakkı</p>
      </div>
    </div>
  )
}

export function FreezeNote({ sky }: { sky: SkyState }) {
  const yesterday = dayKey(addDays(new Date(), -1))
  const frozeYesterday = sky.frozenOn.includes(yesterday)
  const brokeYesterday = sky.brokenOn === yesterday
  return (
    <p className="text-sm text-muted">
      {brokeYesterday
        ? 'Dün ikinizden biri boş geçti ve dondurma hakkı yoktu; seri sıfırlandı. Bugün yeni bir seri başlıyor.'
        : frozeYesterday
          ? 'Dün boş geçti ama dondurma hakkınız seriyi korudu. Hak, yeni takımyıldızına geçince geri gelir.'
          : sky.freeze
            ? 'Bir gün kaçırırsanız dondurma hakkı kendiliğinden kullanılır ve seri bozulmaz. Her yeni takımyıldızında hak yenilenir.'
            : 'Dondurma hakkınızı kullandınız; bu takımyıldızı bitince geri gelir. O zamana kadar her gün sayılır.'}
    </p>
  )
}

/** Each person's part today. */
export function TodayParts({ sky, me }: { sky: SkyState; me?: string }) {
  return (
    <ul className="divide-y divide-line">
      {PEOPLE.map((p) => {
        const done = sky.today[p.id]
        return (
          <li key={p.id} className="flex items-center gap-3 py-2.5">
            <span
              className="grid size-6 shrink-0 place-items-center rounded-full border-[1.5px]"
              style={done ? { background: p.color, borderColor: p.color, color: '#fff' } : { borderColor: p.color, borderStyle: 'dashed' }}
            >
              {done && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="flex-1 font-medium">
              {p.name}
              {p.id === me && <span className="font-normal text-muted"> (sen)</span>}
            </span>
            <span className={`text-sm ${done ? 'font-medium text-accent' : 'text-muted'}`}>{done ? 'Payını bitirdi' : 'Henüz değil'}</span>
          </li>
        )
      })}
    </ul>
  )
}

function MiniConstellation({ c, lit }: { c: Constellation; lit: number }) {
  return (
    <svg viewBox="-6 -6 112 112" className="size-14 shrink-0 rounded-md bg-[#0F1530]" aria-hidden>
      {c.lines.map(([a, b]) => (
        <line
          key={`${a}-${b}`}
          x1={c.stars[a].x}
          y1={c.stars[a].y}
          x2={c.stars[b].x}
          y2={c.stars[b].y}
          stroke="#E9D29C"
          strokeOpacity={a < lit && b < lit ? 0.7 : 0.15}
          strokeWidth="2"
        />
      ))}
      {c.stars.map((s, i) => (
        <circle key={s.name} cx={s.x} cy={s.y} r={i < lit ? 4.5 : 3} fill={i < lit ? '#FFF6DC' : '#5A6690'} />
      ))}
    </svg>
  )
}

/** Every constellation in order with how long its streak is, what is done and what is next. */
export function ConstellationPath({ sky }: { sky: SkyState }) {
  const currentIndex = CONSTELLATIONS.indexOf(sky.current)
  const doneIds = new Map(sky.completed.filter((c) => c.round === sky.round).map((c) => [c.constellation.id, c.date]))
  return (
    <ol className="divide-y divide-line border-y border-line">
      {CONSTELLATIONS.map((c, i) => {
        const finished = doneIds.get(c.id)
        const current = i === currentIndex
        const lit = finished ? c.stars.length : current ? sky.lit : 0
        return (
          <li key={c.id} className={`flex items-center gap-4 py-3 ${!finished && !current ? 'opacity-60' : ''}`}>
            <MiniConstellation c={c} lit={lit} />
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg leading-tight">
                {c.name} <span className="font-sans text-sm text-muted">{c.latin}</span>
              </p>
              <p className="text-sm text-muted">
                {finished ? `${fmt(finished, 'd MMMM')} günü tamamlandı` : current ? `Şu an: ${sky.lit} / ${c.stars.length} yıldız` : 'Önceki tamamlanınca açılır'}
              </p>
            </div>
            <span className="shrink-0 font-display text-lg tabular-nums">{gun(c.stars.length)}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** The last two weeks: shared, frozen or missed. */
export function DayStrip({ sky }: { sky: SkyState }) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i - 13))
  return (
    <div>
      <div className="grid grid-cols-14 gap-1.5">
        {days.map((d) => {
          const key = dayKey(d)
          const state = sky.days[key]
          const label = state === 'shared' ? 'yıldız yandı' : state === 'frozen' ? 'dondurma hakkıyla korundu' : state === 'missed' ? 'seri koptu' : 'henüz yok'
          return (
            <div key={key} className="text-center" title={`${fmt(d, 'd MMMM')}: ${label}`}>
              <span
                className={`mx-auto grid aspect-square w-full max-w-8 place-items-center rounded-full ${
                  state === 'shared'
                    ? 'bg-[#171A2B] text-[#F3E3B8]'
                    : state === 'frozen'
                      ? 'bg-[color:var(--frost-soft)] text-[color:var(--frost)]'
                      : state === 'missed'
                        ? 'border border-danger/50'
                        : 'border border-line'
                }`}
              >
                {state === 'shared' ? '✦' : state === 'frozen' ? <Snowflake className="size-3" /> : null}
              </span>
              <span className="mt-1 block text-[10px] text-muted">{fmt(d, 'EEEEEE')}</span>
            </div>
          )
        })}
      </div>
      <p className="sr-only">
        Son 14 gün:{' '}
        {days.map((d) => `${fmt(d, 'd MMMM')} ${sky.days[dayKey(d)] ?? 'yok'}`).join(', ')}
      </p>
    </div>
  )
}

/** Compact card for the Today screen. */
export function SkyCard({ sky }: { sky: SkyState }) {
  const total = sky.current.stars.length
  const todaySpecial = useTodaySpecial()
  return (
    <Link to="/yildizlar" className="block overflow-hidden rounded-lg text-[#E9ECF5] transition-transform hover:-translate-y-0.5" aria-label={`Ortak seri ${sky.streak} gün. Yıldızları aç.`}>
      <NightSky
        constellation={sky.current}
        lit={sky.lit}
        litToday={sky.litToday}
        special={todaySpecial ? specialLabel(todaySpecial) : undefined}
        compact
        className="h-36 w-full"
      />
      <div className="bg-[#0B0F21] px-4 pb-4 pt-1">
        <div className="flex items-baseline justify-between">
          <p className="label !text-[#C9B27E]">Ortak seri</p>
          <p className="text-xs text-[#9AA5C4]">
            {sky.current.name} · {sky.lit}/{total}
          </p>
        </div>
        <p className="font-display text-3xl">
          {sky.streak} <span className="text-lg">gün</span>
          {sky.freeze && <Snowflake className="ml-2 inline size-4 text-[#9CCBF0]" aria-label="Dondurma hakkı var" />}
        </p>
        <p className="mt-1 text-[13px] text-[#C4CBE0]">
          {PEOPLE.map((p) => `${p.name} ${sky.today[p.id] ? '✓' : '…'}`).join('   ')}
          {sky.litToday ? ' · bugünün yıldızı yandı' : ''}
        </p>
      </div>
    </Link>
  )
}

/** Every constellation finished so far, across rounds, newest first; each opens as its own full sky. */
export function SkyArchive({ sky }: { sky: SkyState }) {
  const [open, setOpen] = useState<number | null>(null)
  const close = useCallback(() => setOpen(null), [])
  const items = [...sky.completed].reverse()
  if (!items.length)
    return <p className="text-sm text-muted">İlk takımyıldızınızı tamamladığınızda burada, kendi gökyüzüyle birlikte saklanır.</p>
  const shown = open !== null ? items[open] : null
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((c, i) => (
          <li key={`${c.constellation.id}-${c.round}`}>
            <button
              onClick={() => setOpen(i)}
              className="block w-full overflow-hidden rounded-lg bg-[#0B0F21] text-left text-[#E9ECF5] transition-transform hover:-translate-y-0.5"
              aria-label={`${c.constellation.name}, ${fmt(c.date, 'd MMMM yyyy')} günü tamamlandı. Gökyüzünü aç.`}
            >
              <ArchiveArt c={c.constellation} />
              <span className="block px-3 pb-3 pt-1">
                <span className="block font-display text-lg leading-tight">{c.constellation.name}</span>
                <span className="block text-xs text-[#9AA5C4]">
                  {fmt(c.date, 'd MMMM yyyy')}
                  {c.round > 1 && ` · ${c.round}. tur`}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {shown &&
        (beachOk() ? (
          <Suspense fallback={null}>
            <BeachExplorer
              sky={sky}
              focus={shown.constellation.id}
              subtitle={`Arşiv · ${shown.constellation.name} · ${fmt(shown.date, 'd MMMM yyyy')}`}
              onClose={close}
            />
          </Suspense>
        ) : (
          <SkyExplorer
            constellation={shown.constellation}
            lit={shown.constellation.stars.length}
            litToday={false}
            subtitle={`Arşiv · ${fmt(shown.date, 'd MMMM yyyy')}`}
            onClose={close}
          />
        ))}
    </>
  )
}

function ArchiveArt({ c }: { c: Constellation }) {
  return (
    <svg viewBox="-10 -10 120 120" className="aspect-square w-full bg-[radial-gradient(circle_at_50%_40%,#1b2148,#0B0F21_70%)]" aria-hidden>
      {c.lines.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={c.stars[a].x} y1={c.stars[a].y} x2={c.stars[b].x} y2={c.stars[b].y} stroke="#E9D29C" strokeOpacity="0.6" strokeWidth="0.8" />
      ))}
      {c.stars.map((s) => (
        <g key={s.name}>
          <circle cx={s.x} cy={s.y} r={6} fill="#F3D9A0" fillOpacity="0.12" />
          <circle cx={s.x} cy={s.y} r={Math.max(1.2, 3 - s.mag * 0.4)} fill="#FFF6DC" />
        </g>
      ))}
    </svg>
  )
}
