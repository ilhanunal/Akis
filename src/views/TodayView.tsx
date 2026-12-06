import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, Plus } from 'lucide-react'
import type { Habit } from '../types'
import { useTasks } from '../store/tasks'
import { useHabits } from '../store/habits'
import { useSettings } from '../store/settings'
import { useCloud } from '../store/cloud'
import { PEOPLE } from '../lib/cloud/config'
import { useUI } from '../store/ui'
import { dayKey, fmt, greeting, isOverdue, todayKey } from '../lib/dates'
import { canTickToday, scheduleLabel, streakLabel } from '../lib/habits'
import { useSky } from '../lib/useSky'
import { Messages } from '../components/cloud/Messages'
import { StepsCard } from '../components/cloud/Steps'
import { InstallHint } from '../components/cloud/AppSettings'
import { SkyCard } from '../components/stars/SkyParts'
import { TaskRow } from '../components/common/TaskRow'
import { useIsPhone } from '../lib/useMedia'

function Section({ title, count, aside, children }: { title: string; count?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-1 flex items-baseline justify-between gap-2 px-2">
        <h2 className="label">
          {title}
          {count !== undefined && <span className="ml-2 font-normal tabular-nums text-faint">{count}</span>}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** A habit due today, ticked like a task. */
function HabitRow({ habit }: { habit: Habit }) {
  const toggle = useHabits((s) => s.toggleToday)
  const toast = useUI((s) => s.toast)
  const done = !!habit.log[todayKey()]
  return (
    <li className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-sunken">
      <button
        role="checkbox"
        aria-checked={done}
        aria-label={`${habit.name}: ${done ? 'yapılmadı olarak işaretle' : 'yapıldı olarak işaretle'}`}
        onClick={() => {
          toggle(habit.id)
          if (!done) toast('Alışkanlık işaretlendi')
        }}
        className="grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors"
        style={done ? { background: habit.color, borderColor: habit.color, color: '#fff' } : { borderColor: habit.color }}
      >
        {done && <Check className="size-3.5" strokeWidth={3} />}
      </button>
      <span className={`min-w-0 flex-1 truncate ${done ? 'text-muted line-through decoration-faint' : ''}`}>
        <span className="mr-1.5" aria-hidden>
          {habit.icon}
        </span>
        {habit.name}
      </span>
      <span className="shrink-0 text-[11px] uppercase tracking-[0.08em] text-muted max-sm:hidden">
        Alışkanlık · {done ? streakLabel(habit) : scheduleLabel(habit)}
      </span>
    </li>
  )
}

export function TodayView() {
  const tasks = useTasks((s) => s.tasks)
  const addTask = useTasks((s) => s.addTask)
  const habits = useHabits((s) => s.habits)
  const localName = useSettings((s) => s.name)
  const person = useCloud((s) => s.person)
  const workspace = useCloud((s) => s.workspace)
  const sky = useSky()
  // A phone shows only today's list; the rest lives in its own tabs.
  const phone = useIsPhone()
  const name = PEOPLE.find((p) => p.id === person)?.name ?? localName
  // Your own workspace greets you; the other person's is titled as theirs.
  const owner = workspace && workspace !== person ? PEOPLE.find((p) => p.id === workspace) : undefined
  const heading = owner ? `${owner.of} bugünü` : `${greeting()}${name ? `, ${name}` : ''}`
  const toast = useUI((s) => s.toast)
  const [draft, setDraft] = useState('')

  const today = todayKey()
  const completedToday = (iso?: string) => !!iso && dayKey(new Date(iso)) === today
  const overdue = tasks.filter((t) => t.status !== 'done' && isOverdue(t.dueDate))
  const dueToday = tasks.filter((t) => t.dueDate === today || (t.status === 'done' && completedToday(t.completedAt)))
  const inProgress = tasks.filter((t) => t.status === 'doing' && t.dueDate !== today && !isOverdue(t.dueDate))
  // Only habits the schedule asks for today (or already ticked today) join the list.
  const todaysHabits = habits.filter((h) => canTickToday(h).ok)

  const items = [
    ...dueToday.map((t) => ({ key: t.id, done: t.status === 'done', node: <TaskRow key={t.id} task={t} /> })),
    ...todaysHabits.map((h) => ({ key: h.id, done: !!h.log[today], node: <HabitRow key={h.id} habit={h} /> })),
  ].sort((a, b) => Number(a.done) - Number(b.done))
  const doneCount = items.filter((i) => i.done).length
  const progress = items.length ? doneCount / items.length : 0

  const add = () => {
    if (!draft.trim()) return
    addTask({ title: draft, dueDate: today })
    setDraft('')
    toast('Bugüne eklendi')
  }

  return (
    <div className="mx-auto max-w-6xl">
      <InstallHint />
      <header className="mb-6 border-b border-ink pb-3 md:mb-8 md:pb-4">
        <p className="label">{fmt(new Date(), 'd MMMM · EEEE')}</p>
        <h1 className="mt-1 font-display text-[2rem] font-medium leading-tight tracking-tight md:text-5xl">{heading}</h1>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          <label className="flex items-center gap-3 border-b border-line px-2 pb-3 pt-1 text-muted focus-within:border-accent">
            <Plus className="size-5 text-faint" />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && add()}
              placeholder="Bugün ne yapacaksın?"
              aria-label="Bugüne görev ekle"
              className="w-full bg-transparent py-1 text-ink outline-none placeholder:text-faint"
            />
            {draft && (
              <button onClick={add} className="shrink-0 rounded-md bg-accent px-3 py-1 text-sm font-medium text-accent-ink">
                Ekle
              </button>
            )}
          </label>

          {overdue.length > 0 && (
            <Section title="Gecikenler" count={overdue.length}>
              <ul>
                {overdue.map((t) => (
                  <TaskRow key={t.id} task={t} showDue />
                ))}
              </ul>
            </Section>
          )}

          <Section
            title="Bugün"
            aside={
              items.length > 0 && (
                <span className="font-display text-lg tabular-nums">
                  {doneCount} <span className="text-muted">/ {items.length}</span>
                </span>
              )
            }
          >
            <div className="mx-2 mb-1 h-[2px] bg-line" aria-hidden>
              <div className="h-full bg-accent transition-[width] duration-700" style={{ width: `${progress * 100}%` }} />
            </div>
            {items.length ? (
              <ul className="divide-y divide-line/70">{items.map((i) => i.node)}</ul>
            ) : (
              <p className="px-2 py-3 text-sm text-muted">
                Bugüne ait görev ya da alışkanlık yok. Yukarıdan ekleyebilir, <Link to="/pano" className="text-accent hover:underline">panodan</Link> bir görev seçebilir ya da{' '}
                <Link to="/aliskanliklar" className="text-accent hover:underline">alışkanlık</Link> tanımlayabilirsin.
              </p>
            )}
          </Section>

          {!phone && inProgress.length > 0 && (
            <Section title="Devam edenler" count={inProgress.length}>
              <ul>
                {inProgress.map((t) => (
                  <TaskRow key={t.id} task={t} showDue />
                ))}
              </ul>
            </Section>
          )}
        </div>

        {!phone && (
          <aside className="space-y-8">
            {person && sky && <SkyCard sky={sky} />}
            {person && <Messages me={person} />}
            {person && workspace && <StepsCard owner={workspace} me={person} />}
            {!person && (
              <p className="text-sm text-muted">
                Günün akışı: {doneCount} / {items.length} tamamlandı.
              </p>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
