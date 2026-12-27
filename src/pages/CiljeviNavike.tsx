import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Savings } from '../ui/Savings'
import { AddWeight } from '../ui/AddWeight'
import { useKind, useVersion } from '../lib/store'
import type { GoalData } from '../lib/types'
import { daysBetween, today } from '../lib/dates'
import { toggleHabit, useSettings } from '../lib/logic'
import { fmt, goalLabel, goalProgress, isYesNo, progressColor } from '../lib/goals'
import { TARGET_PCT, TRACK_START, caloriesOk, eatenToday, habitStats, quotaHabits } from '../lib/habits'
import { go } from '../lib/router'
import { Card, PageHeader, cx } from '../ui/kit'
import { GoalCounter } from '../ui/GoalCounter'

export default function CiljeviNavike() {
  useVersion()
  const date = today()
  const goals = useKind<GoalData>('goal').sort((a, b) => a.data.order - b.data.order)
  const [saving, setSaving] = useState<string | null>(null)
  const [, setSettings] = useSettings()
  const [addingKg, setAddingKg] = useState(false)
  return (
    <div>
      <PageHeader
        title="Ciljevi i navike"
        right={
          <div className="flex gap-3 text-sm">
            <a href="#/podesavanja" className="text-accent">Uredi ciljeve</a>
          </div>
        }
      />
      {goals.length > 0 ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 text-left w-full">
          {goals.map((g) => {
            const p = goalProgress(g.data)
            const { title, deadline } = goalLabel(g.data)
            const yn = isYesNo(g.data)
            const left = deadline ? daysBetween(date, deadline) : null
            const col = progressColor(p.pct)
            return (
              <div key={g.id} role="button" title="Ciljevi" onClick={() => go('podesavanja')} className="min-w-0 rounded-xl border border-line bg-paper-raised px-4 py-3 cursor-pointer hover:border-ink-faint">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold leading-tight truncate">{title}</span>
                  <span className="flex items-center gap-2">
                    {(g.data.type === 'espb' || isMoney(g.data)) && (
                      <button
                        title={g.data.type === 'espb' ? '+1 ESPB' : 'Dodaj u ušteđevinu'}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (g.data.type === 'espb') setSettings((d) => ({ ...d, baseEspb: (d.baseEspb ?? 0) + 1 }))
                          else setSaving(g.id)
                        }}
                        className="w-7 h-7 rounded-full border border-line grid place-items-center text-ink-soft hover:text-ink hover:border-ink"
                      >
                        <Plus size={15} />
                      </button>
                    )}
                    <span className="text-lg font-bold tabular leading-none" style={{ color: col }}>
                      {Math.round(p.pct)}%
                    </span>
                  </span>
                </div>
                <div className="mt-1 tabular truncate">
                  {yn ? (
                    <span className="text-sm text-ink-soft">{p.pct >= 100 ? '✓ Ispunjeno' : 'Još nije'}</span>
                  ) : p.current === null ? (
                    <span className="text-sm text-ink-soft">{p.text}</span>
                  ) : (
                    <>
                      <span className="text-base font-semibold">{fmt(p.current)}</span>
                      <span className="text-sm text-ink-faint">
                        {' '}
                        / {fmt(g.data.target)} {p.unit}
                      </span>
                    </>
                  )}
                </div>
                <div className="h-2.5 rounded-full bg-paper-sunk overflow-hidden mt-2">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(p.pct, 2)}%`, background: col }} />
                </div>
                {(g.data.type === 'kg' || g.data.unit === 'kg') && (
                  <div className="flex gap-1.5 mt-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setAddingKg(true)
                      }}
                      className="px-2.5 py-1 rounded-lg border border-line text-xs font-semibold hover:border-ink inline-flex items-center gap-1"
                    >
                      <Plus size={13} /> Dodaj kg
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        go('kilaza')
                      }}
                      className="px-2.5 py-1 rounded-lg border border-line text-xs text-ink-soft hover:border-ink hover:text-ink"
                    >
                      Kilaža →
                    </button>
                  </div>
                )}
                {deadline && (
                  <div className="text-xs text-ink-faint tabular mt-1.5 truncate">
                    do {deadline.slice(8, 10)}.{deadline.slice(5, 7)}.{deadline.slice(0, 4)}. ·{' '}
                    {left !== null && left >= 0 ? `još ${left} dana` : 'rok prošao'}
                  </div>
                )}
                <GoalCounter id={g.id} data={g.data} compact />
              </div>
            )
          })}
        </div>
      ) : (
        <a href="#/podesavanja" className="text-xs text-accent mb-3 inline-block">
          + Postavi ciljeve
        </a>
      )}


      <HabitsTodayRow date={date} />
      <Habits2027 />
      <Savings goalId={saving} onClose={() => setSaving(null)} />
      <AddWeight open={addingKg} onClose={() => setAddingKg(false)} />
    </div>
  )
}

/** Čipovi: navike sa kvotom (štikliranje danas, prikaz ove nedelje), Gym (prikaz), kalorije. */
function HabitsTodayRow({ date }: { date: string }) {
  useVersion()
  const [settings] = useSettings()
  const stats = habitStats()
  const eaten = eatenToday(date)
  const kcalOk = caloriesOk(date)
  const gym = stats.find((s) => s.key === 'gym')
  return (
    <div className="flex flex-wrap items-center gap-1.5 mb-3">
      <span className="text-xs font-semibold text-ink-faint uppercase tracking-wide mr-1">Navike danas</span>
      {quotaHabits().map((h) => {
        const done = h.data.doneDates.includes(date)
        const st = stats.find((s) => s.key === h.id)
        return (
          <button
            key={h.id}
            onClick={() => toggleHabit(h.id, date)}
            title={done ? 'Urađeno danas — klik da poništiš' : 'Klikni kad uradiš'}
            className={cx(
              'px-3 py-1 rounded-full text-sm border transition tabular',
              done ? 'bg-emerald-600 border-emerald-600 text-white' : 'meal-todo text-ink-soft',
            )}
          >
            {done ? '✓ ' : ''}
            {(h.data.alias || h.data.name).replace(/\s*\d+x$/i, '')} {st?.week?.done ?? 0}/{h.data.perWeek}
          </button>
        )
      })}
      {gym && (
        <a
          href="#/trening"
          title="Štiklira se u Treningu"
          className={cx(
            'px-3 py-1 rounded-full text-sm border tabular',
            (gym.week?.done ?? 0) >= 4 ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-line bg-paper-raised text-ink-soft hover:border-ink-faint',
          )}
        >
          Gym {gym.week?.done ?? 0}/4
        </a>
      )}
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
    <Card className="px-4 py-3">
      <div className="flex items-baseline justify-between mb-2">
        <h2 className="text-base font-semibold">Navike {TRACK_START.slice(0, 4)}</h2>
        <span className="text-xs text-ink-faint">cilj ≥{TARGET_PCT}% · od 1.1.</span>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-3">
        {stats.map((s) => {
          const ok = s.pct !== null && s.pct >= TARGET_PCT
          const col = s.pct === null ? undefined : ok ? '#16a34a' : progressColor(Math.min(100, (s.pct / TARGET_PCT) * 100))
          return (
            <div key={s.key}>
              <div className="flex items-baseline gap-2">
                <span className="font-semibold flex-1 min-w-0 truncate">{s.name}</span>
                <span className="text-xs text-ink-faint tabular">{s.started ? `${s.done}/${s.planned}` : ''}</span>
                <span className={cx('tabular font-semibold w-20 text-right whitespace-nowrap', ok && 'text-emerald-600')} style={ok ? undefined : { color: col }}>
                  {!s.started ? 'od 1.1.' : s.pct === null ? '—' : `${ok ? '✓ ' : ''}${s.pct}%`}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-paper-sunk overflow-hidden mt-1">
                <div className="h-full rounded-full" style={{ width: `${s.pct ?? 0}%`, background: col ?? 'transparent' }} />
              </div>
              <div className="text-xs text-ink-faint tabular mt-0.5">
                godišnje {s.year.done} od {s.year.planned} (min. {s.year.min})
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

function isMoney(g: GoalData) {
  return g.type === 'novac' || /(eur|€|evra|rsd|din)/i.test(`${g.unit ?? ''} ${g.title}`)
}
