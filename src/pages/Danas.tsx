import { useState } from 'react'
import { useKind, useVersion } from '../lib/store'
import type { Category, EventData, GoalData } from '../lib/types'
import { addDays, fmtLong, fmtShort, inDays, today, daysBetween } from '../lib/dates'
import { habitDone, isResolved, occursOn, openDeadlines, toggleEventDone, toggleHabit, useSettings } from '../lib/logic'
import { counterState, fmt, goalLabel, goalProgress, isYesNo, nextMilestone, progressColor, resetCounter } from '../lib/goals'
import { TARGET_PCT, TRACK_START, caloriesOk, eatenToday, habitStats, habitsDue } from '../lib/habits'
import { RotateCcw } from 'lucide-react'
import { PERIODS } from '../data/ftn'
import { go } from '../lib/router'
import { Card, Dot, cx } from '../ui/kit'
import { ObligationList } from '../ui/ObligationList'

function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'Laku noć'
  if (h < 11) return 'Dobro jutro'
  if (h < 18) return 'Dobar dan'
  return 'Dobro veče'
}

export default function Danas() {
  useVersion()
  const date = today()
  const [settings] = useSettings()
  const goals = useKind<GoalData>('goal').sort((a, b) => a.data.order - b.data.order)
  const events = useKind<EventData>('event')
  const cats = useKind<Category>('category')
  const [allUpcoming, setAllUpcoming] = useState(false)

  // Uskoro: sve iz kalendara u narednih 14 (ili 90) dana
  const catMap = new Map(cats.map((c) => [c.id, c.data]))
  const deadlines = openDeadlines()
  const horizon = addDays(date, allUpcoming ? 90 : 14)
  const upcoming: { date: string; title: string; sub?: string; time?: string; place?: string; color: string; id: string }[] = []
  for (const e of events) {
    const c = e.data.categoryId ? catMap.get(e.data.categoryId) : undefined
    const sub = c && c.name !== e.data.title ? c.name : undefined
    if (e.data.repeat === 'yearly') {
      let next = date.slice(0, 4) + e.data.date.slice(4)
      if (next < date) next = String(Number(date.slice(0, 4)) + 1) + e.data.date.slice(4)
      if (next <= horizon) upcoming.push({ date: next, title: e.data.title, sub, color: c?.color ?? '#f97316', id: e.id + next })
      continue
    }
    if (e.data.repeat !== 'none') continue
    if (e.data.deadline || isResolved(e.data, date)) continue
    const last = e.data.endDate ?? e.data.date
    if (last < date || e.data.date > horizon) continue
    upcoming.push({
      date: e.data.date < date ? date : e.data.date,
      title: e.data.title,
      sub,
      time: e.data.start ? `${e.data.start}${e.data.end ? '–' + e.data.end : ''}` : undefined,
      place: e.data.place,
      color: c?.color ?? '#64748b',
      id: e.id,
    })
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date))
  const nextPeriod = PERIODS.filter((p) => p.kind === 'rok' && p.to >= date && p.from <= horizon).sort((a, b) => a.from.localeCompare(b.from))[0]
  const onTrip = events.find((e) => e.data.endDate && occursOn(e.data, date))

  return (
    <div className="md:flex md:flex-col md:flex-1 md:min-h-0">
      {/* Zaglavlje + ciljevi u jednom redu */}
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 mb-3">
        <div>
          <div className="text-xs text-ink-faint">{fmtLong(date)}</div>
          <h1 className="text-xl font-semibold tracking-tight">
            {greeting()}
            {settings.name ? `, ${settings.name}` : ''}
            {onTrip && <span className="text-sm font-normal text-violet-600 ml-2">· na putu: {onTrip.data.title}</span>}
          </h1>
        </div>
      </header>

      {goals.length > 0 ? (
        <div className="flex gap-4 mb-3 text-left w-full">
          {goals.map((g) => {
            const p = goalProgress(g.data)
            const { title, deadline } = goalLabel(g.data)
            const yn = isYesNo(g.data)
            const counter = counterState(g.data)
            const left = deadline ? daysBetween(date, deadline) : null
            const reached = p.pct >= 100
            const ms = g.data.type === 'kg' || g.data.unit === 'kg' ? nextMilestone(g.data, p.current) : null
            return (
              <div key={g.id} role="button" title="Ciljevi" onClick={() => go('ciljevi')} className="flex-1 min-w-0 rounded-xl border border-line bg-paper-raised px-4 py-3 cursor-pointer hover:border-ink-faint">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold leading-tight truncate">{title}</span>
                  {!(yn && counter) && (
                    <span className={cx('text-lg font-bold tabular leading-none', reached ? 'text-emerald-600' : 'text-ink-soft')}>{Math.round(p.pct)}%</span>
                  )}
                </div>
                {yn && counter ? (
                  <>
                    <div className="mt-1 tabular">
                      <span className="text-ink-faint text-sm">{counter.label}: </span>
                      <span className="text-lg font-bold">{counter.started ? `${counter.days} d` : 'od 1.1.'}</span>
                      <span className="text-ink-faint text-sm"> · Rekord: </span>
                      <span className="text-sm font-semibold">{counter.best} d</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-ink-faint mt-2">
                      <span>{reached ? '✓ Ispunjeno' : 'Još nije'}{deadline ? ` · do ${deadline.slice(8, 10)}.${deadline.slice(5, 7)}.${deadline.slice(0, 4)}.` : ''}</span>
                      <GoalReset id={g.id} />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mt-1 tabular truncate">
                      {yn ? (
                        <span className="text-sm text-ink-soft">{reached ? '✓ Ispunjeno' : 'Još nije'}</span>
                      ) : p.current === null ? (
                        <span className="text-sm text-ink-soft">{p.text}</span>
                      ) : (
                        <>
                          <span className="text-base font-semibold">{fmt(p.current)}</span>
                          <span className="text-sm text-ink-faint">
                            {' '}
                            / {fmt(g.data.target)} {p.unit}
                          </span>
                          {ms && (
                            <span className="text-xs text-ink-soft">
                              {' '}
                              · sledeće {fmt(ms.value)} do {Number(ms.date.slice(8, 10))}.{Number(ms.date.slice(5, 7))}.
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    <div className="h-2.5 rounded-full bg-paper-sunk overflow-hidden mt-2">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(p.pct, 2)}%`, background: progressColor(p.pct) }} />
                    </div>
                    {deadline && (
                      <div className="text-xs text-ink-faint tabular mt-1.5 truncate">
                        do {deadline.slice(8, 10)}.{deadline.slice(5, 7)}.{deadline.slice(0, 4)}. ·{' '}
                        {left !== null && left >= 0 ? `još ${left} dana` : 'rok prošao'}
                      </div>
                    )}
                  </>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <a href="#/ciljevi" className="text-xs text-accent mb-3 inline-block">
          + Postavi ciljeve
        </a>
      )}

      <HabitsTodayRow date={date} />

      <div className="md:flex-1 md:min-h-0 grid md:grid-cols-[1fr_320px] gap-4">
        {/* Obaveze */}
        <Card className="flex flex-col min-h-0">
          <div className="flex items-center justify-between px-4 pt-3 pb-1">
            <h2 className="text-base font-semibold">Obaveze za danas</h2>
          </div>
          <div className="px-4 pb-3 md:overflow-y-auto md:min-h-0 md:flex-1">
            <ObligationList date={date} kinds={['event', 'class', 'training']} />
          </div>
        </Card>

        <div className="flex flex-col gap-4 min-h-0">
          <Habits2027 />

          {/* Rokovi + Uskoro */}
          <Card className="flex flex-col min-h-0 flex-1">
            <div className="flex items-center justify-between px-4 pt-3 pb-1">
              <h2 className="text-base font-semibold">Uskoro</h2>
              <div className="flex rounded-lg bg-paper-sunk p-0.5 text-xs">
                {[14, 90].map((n) => {
                  const on = (n === 90) === allUpcoming
                  return (
                    <button
                      key={n}
                      onClick={() => setAllUpcoming(n === 90)}
                      className={cx('px-2.5 py-1 rounded-md', on ? 'bg-paper-raised font-semibold shadow-sm' : 'text-ink-faint hover:text-ink')}
                    >
                      {n} dana
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="px-4 pb-2 md:overflow-y-auto md:min-h-0 md:flex-1">
              {deadlines.length > 0 && (
                <div className="space-y-1.5 py-1.5 mb-1 border-b border-line">
                  <div className="text-xs font-semibold text-ink-faint uppercase tracking-wide">Rokovi</div>
                  {deadlines.map((e) => {
                    const c = e.data.categoryId ? catMap.get(e.data.categoryId) : undefined
                    const left = daysBetween(date, e.data.date)
                    return (
                      <div
                        key={e.id}
                        role="button"
                        tabIndex={0}
                        title="Klikni kad završiš — nestaje iz kalendara"
                        onClick={() => toggleEventDone(e.id, date)}
                        className="meal-todo rounded-lg border px-2.5 py-1.5 cursor-pointer select-none"
                      >
                        <div className="text-sm leading-tight truncate">
                          <span className="font-semibold">{e.data.title}</span>
                          {c && c.name !== e.data.title && <span className="text-ink-soft"> {c.name}</span>}
                        </div>
                        <div className="flex justify-between text-xs mt-0.5">
                          <span className="text-ink-faint">
                            do {fmtShort(e.data.date)}
                            {e.data.start ? ` u ${e.data.start}` : ''}
                          </span>
                          <span className={cx('tabular', left <= 3 ? 'text-amber-600 font-semibold' : 'text-ink-faint')}>
                            {left < 0 ? `kasni ${-left} d` : left === 0 ? 'danas' : `još ${left} d`}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              {upcoming.length === 0 && !nextPeriod ? (
                <div className="text-sm text-ink-faint py-3">{allUpcoming ? 'Ništa u narednih 90 dana.' : 'Ništa u narednih 14 dana.'}</div>
              ) : (
                <ul className="divide-y divide-line">
                  {upcoming.map((u) => {
                    const d = daysBetween(date, u.date)
                    return (
                      <li key={u.id} className="flex items-center gap-2.5 py-2">
                        <Dot color={u.color} size={8} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm leading-tight truncate">
                            <span className="font-semibold">{u.title}</span>
                            {u.sub && <span className="text-ink-soft"> {u.sub}</span>}
                          </div>
                          <div className="text-xs text-ink-faint truncate">
                            {fmtShort(u.date)}
                            {u.time && ` · ${u.time}`}
                            {u.place && ` · ${u.place}`}
                          </div>
                        </div>
                        <span className={cx('text-xs tabular shrink-0', d <= 3 ? 'text-amber-600 font-semibold' : 'text-ink-faint')}>{inDays(u.date)}</span>
                      </li>
                    )
                  })}
                  {nextPeriod && (
                    <li className="flex items-center gap-2.5 py-2">
                      <span className="w-2 h-2 rounded-full tint ring-1 ring-line" style={{ '--tint': nextPeriod.tint } as React.CSSProperties} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm leading-tight truncate">{nextPeriod.name}</div>
                        <div className="text-xs text-ink-faint">
                          {fmtShort(nextPeriod.from)} – {fmtShort(nextPeriod.to)}
                        </div>
                      </div>
                      <span className="text-xs tabular text-ink-faint shrink-0">{nextPeriod.from <= date ? 'u toku' : inDays(nextPeriod.from)}</span>
                    </li>
                  )}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

function GoalReset({ id }: { id: string }) {
  return (
    <button
      title="Reset — brojač kreće od 0, rekord ostaje"
      className="text-ink-faint hover:text-ink inline-flex items-center gap-1"
      onClick={(e) => {
        e.stopPropagation()
        if (confirm('Resetovati brojač? Kreće od 0, rekord ostaje.')) resetCounter(id)
      }}
    >
      <RotateCcw size={12} /> Reset
    </button>
  )
}

/** Kompaktan red: navike zakazane za danas + čip kalorija. */
function HabitsTodayRow({ date }: { date: string }) {
  const [settings] = useSettings()
  const habits = habitsDue(date)
  const eaten = eatenToday(date)
  const kcalOk = caloriesOk(date)
  return (
    <div className="flex flex-wrap items-center gap-1.5 mb-3">
      <span className="text-xs font-semibold text-ink-faint uppercase tracking-wide mr-1">Navike danas</span>
      {habits.map((h) => {
        const done = habitDone(h.data, date)
        return (
          <button
            key={h.id}
            onClick={() => toggleHabit(h.id, date)}
            className={cx(
              'px-3 py-1 rounded-full text-sm border transition',
              done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-line bg-paper-raised text-ink-soft hover:border-ink-faint',
            )}
          >
            {done ? '✓ ' : ''}
            {h.data.alias || h.data.name}
          </button>
        )
      })}
      <a
        href="#/ishrana"
        className={cx(
          'px-3 py-1 rounded-full text-sm border tabular',
          kcalOk ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-line bg-paper-raised text-ink-soft hover:border-ink-faint',
        )}
        title="Iz Ishrane (pojedeno)"
      >
        Kalorije {Math.round(eaten.kcal)}/{settings.kcalGoal}
      </a>
    </div>
  )
}

/** Procenat ispunjenja od 1.1.2027, cilj ≥80%. */
function Habits2027() {
  useVersion()
  const stats = habitStats()
  return (
    <Card className="shrink-0 px-4 py-3">
      <div className="flex items-baseline justify-between mb-1.5">
        <h2 className="text-base font-semibold">Navike {TRACK_START.slice(0, 4)}</h2>
        <span className="text-xs text-ink-faint">cilj ≥{TARGET_PCT}%</span>
      </div>
      <div className="space-y-1">
        {stats.map((s) => {
          const ok = s.pct !== null && s.pct >= TARGET_PCT
          return (
            <div key={s.key} className="flex items-baseline gap-2 text-sm">
              <span className="flex-1 min-w-0 truncate">
                {s.name}
                {s.year && s.started && (
                  <span className="text-xs text-ink-faint">
                    {' '}
                    · {s.year.done} od {s.year.planned} (min. {s.year.min})
                  </span>
                )}
              </span>
              <span className={cx('tabular shrink-0', ok ? 'text-emerald-600 font-semibold' : 'text-ink-soft')}>
                {!s.started ? 'od 1.1.' : s.pct === null ? '—' : `${ok ? '✓ ' : ''}${s.pct}%`}
              </span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
