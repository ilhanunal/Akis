import { useMemo, useState } from 'react'
import { ChevronDown, Lock } from 'lucide-react'
import { PEOPLE, SHARED, otherThan, personOf } from '../../lib/cloud/config'
import { saveRow } from '../../lib/cloud/global'
import { questionFor } from '../../lib/questions'
import { dayKey, fmt } from '../../lib/dates'
import { useAllAnswers, useAnswers } from '../../store/global'
import type { Answer } from '../../types'

/** One question a day for both of you. Answers stay hidden until you have both answered. */
export function DayQuestion({ me }: { me: string }) {
  const today = dayKey()
  const question = questionFor(today)
  const answers = useAnswers(today)
  const mine = answers[me]
  const other = otherThan(me)
  const theirs = answers[other.id]
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)

  const save = () => {
    const text = draft.trim()
    if (!text) return
    const answer: Answer = { id: `answer-${today}-${me}`, date: today, by: me, text, createdAt: mine?.createdAt ?? new Date().toISOString() }
    void saveRow(SHARED, 'answer', answer)
    setEditing(false)
  }

  const both = !!mine && !!theirs

  return (
    <section
      className="rounded-lg border border-white/10 bg-ink p-5 text-bg"
      // A night card in every theme: the colours are pinned here instead of following the palette.
      style={{ '--ink': '#171A2B', '--bg': '#F4F1EA' } as React.CSSProperties}
      aria-labelledby="day-question"
    >
      <h2 id="day-question" className="label !text-[color:var(--gold)]">
        Günün sorusu
      </h2>
      <p className="mt-2 font-display text-[1.35rem] leading-snug">{question}</p>

      {(!mine || editing) && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <label htmlFor="answer" className="sr-only">
            Cevabın
          </label>
          <textarea
            id="answer"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                save()
              }
            }}
            rows={2}
            placeholder={theirs ? `${other.name} cevapladı. Seninki gelince ikisi de açılacak.` : 'Cevabını yaz…'}
            className="field-sizing-content min-h-16 w-full resize-none rounded-md border border-white/15 bg-white/5 px-3 py-2 text-[15px] text-bg outline-none placeholder:text-bg/55 focus:border-[color:var(--gold)]"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs text-bg/65">
              <Lock className="size-3.5" /> İkiniz de cevaplayınca görünür
            </span>
            <button disabled={!draft.trim()} className="rounded-md bg-[color:var(--gold)] px-3 py-1.5 text-sm font-medium text-ink disabled:opacity-40">
              Cevapla
            </button>
          </div>
        </form>
      )}

      {mine && !editing && (
        <div className="mt-4 space-y-3">
          {PEOPLE.map((p) => {
            const a = answers[p.id]
            const visible = p.id === me || both
            return (
              <div key={p.id} className="border-t border-white/10 pt-3">
                <p className="text-xs font-medium tracking-wide text-bg/65">{p.name}</p>
                {a ? (
                  visible ? (
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px]">{a.text}</p>
                  ) : (
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-bg/65">
                      <Lock className="size-3.5" /> Cevapladı, sen de cevaplayınca açılacak
                    </p>
                  )
                ) : (
                  <p className="mt-0.5 text-sm text-bg/65">Henüz cevaplamadı</p>
                )}
              </div>
            )
          })}
          {!both && (
            <button
              onClick={() => {
                setDraft(mine.text)
                setEditing(true)
              }}
              className="text-xs text-bg/70 underline underline-offset-4 hover:text-bg"
            >
              Cevabını düzenle
            </button>
          )}
        </div>
      )}
      <EarlierQuestions today={today} />
    </section>
  )
}

/** Past questions you both answered, newest first. */
function EarlierQuestions({ today }: { today: string }) {
  const all = useAllAnswers()
  const [open, setOpen] = useState(false)
  const days = useMemo(() => {
    const byDate = new Map<string, Answer[]>()
    for (const a of all) if (a.date < today) byDate.set(a.date, [...(byDate.get(a.date) ?? []), a])
    return [...byDate.entries()].filter(([, list]) => list.length >= PEOPLE.length).sort((a, b) => b[0].localeCompare(a[0]))
  }, [all, today])
  if (!days.length) return null
  return (
    <div className="mt-4 border-t border-white/10 pt-3">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-1 text-sm text-bg/75 hover:text-bg">
        <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} /> Önceki sorular ({days.length})
      </button>
      {open && (
        <ul className="mt-3 max-h-80 space-y-4 overflow-y-auto pr-1">
          {days.map(([date, list]) => (
            <li key={date}>
              <p className="text-xs text-bg/60">{fmt(date, 'd MMMM')}</p>
              <p className="font-display text-base">{questionFor(date)}</p>
              {list.map((a) => (
                <p key={a.id} className="mt-1 text-sm">
                  <span className="text-bg/65">{personOf(a.by)?.name}: </span>
                  {a.text}
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
