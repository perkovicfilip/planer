import { store } from './store'
import { addDays, daysBetween, today, weekday } from './dates'
import { getSettings, mealDayFor, totals } from './logic'
import { listActivities } from './activities'
import { GYM_PER_WEEK, sessionDates } from './training'
import type { HabitData } from './types'

/** Početak praćenja navika i cilj. */
export const TRACK_START = '2027-01-01'
export const TARGET_PCT = 80

/** Dan u ishrani je ispunjen ako POJEDENI obroci daju ≥95% cilja kcal i proteina. */
export function caloriesOk(date: string): boolean {
  const s = getSettings()
  const t = totals(mealDayFor(date)?.data.meals ?? [])
  return t.kcal >= s.kcalGoal * 0.95 && t.protein >= s.proteinGoal * 0.95
}

export function eatenToday(date: string) {
  return totals(mealDayFor(date)?.data.meals ?? [])
}

/** Aktivnost iz Treninga koja je teretana (koristi treninge). */
export function gymActivity() {
  const acts = listActivities()
  return acts.find((a) => a.data.usesWorkouts) ?? acts.find((a) => /teretan|gym/i.test(a.data.name))
}

/** Navike sa nedeljnom kvotom (Abs 3x, Šrot 3x…). */
export function quotaHabits() {
  return store
    .list<HabitData>('habit')
    .filter((h) => h.data.perWeek && !h.data.hidden && !h.data.archived)
    .sort((a, b) => a.data.order - b.data.order)
}

/** Ponedeljak tekuće nedelje. */
function weekStart(d: string) {
  return addDays(d, -weekday(d))
}

export interface HabitStat {
  key: string
  name: string
  started: boolean
  done: number
  planned: number
  pct: number | null
  year: { done: number; planned: number; min: number }
  week?: { done: number; quota: number }
}

/** Kvota po nedelji: planirano = kvota × proteklo nedelja (do juče), urađeno se broji do danas. Višak nadoknađuje manjak. */
function quotaStat(key: string, name: string, perWeek: number, doneOn: (d: string) => boolean): HabitStat {
  const t = today()
  const started = t >= TRACK_START
  let done = 0
  let week = 0
  if (started) {
    const ws = weekStart(t)
    for (let d = TRACK_START; d <= t; d = addDays(d, 1)) {
      if (!doneOn(d)) continue
      done++
      if (d >= ws) week++
    }
  }
  const daysPast = started ? daysBetween(TRACK_START, t) : 0 // dani pre danas
  const planned = Math.round((perWeek * daysPast) / 7)
  const yearPlanned = perWeek * 52
  return {
    key,
    name,
    started,
    done,
    planned,
    pct: !started ? null : planned === 0 ? (done > 0 ? 100 : null) : Math.min(100, Math.round((done / planned) * 100)),
    year: { done, planned: yearPlanned, min: Math.ceil(yearPlanned * (TARGET_PCT / 100)) },
    week: { done: week, quota: perWeek },
  }
}

function kcalStat(): HabitStat {
  const s = getSettings()
  const t = today()
  const started = t >= TRACK_START
  let done = 0
  let planned = 0
  if (started)
    for (let d = TRACK_START; d <= t; d = addDays(d, 1)) {
      const ok = caloriesOk(d)
      if (d === t && !ok) continue
      planned++
      if (ok) done++
    }
  return {
    key: 'kalorije',
    name: `${s.kcalGoal} kcal`,
    started,
    done,
    planned,
    pct: planned ? Math.round((done / planned) * 100) : null,
    year: { done, planned: 365, min: Math.ceil(365 * (TARGET_PCT / 100)) },
  }
}

/** Navike 2027: kalorije, Gym (iz Treninga) i navike sa kvotom. */
export function habitStats(): HabitStat[] {
  const out: HabitStat[] = [kcalStat()]
  const dates = sessionDates()
  out.push(quotaStat('gym', 'Gym 4x', GYM_PER_WEEK, (d) => dates.has(d)))
  for (const h of quotaHabits()) {
    const q = h.data.perWeek!
    out.push(quotaStat(h.id, h.data.alias || h.data.name, q, (d) => h.data.doneDates.includes(d)))
  }
  return out
}

/** Jedna navika po ključu ('kalorije', 'gym', ili id navike) — isti broj kao svuda. */
export function habitStat(key: string): HabitStat | undefined {
  return habitStats().find((s) => s.key === key)
}

/** Tab u koji vodi klik na naviku. */
export function habitRoute(key: string): 'ishrana' | 'trening' | undefined {
  return key === 'kalorije' ? 'ishrana' : key === 'gym' ? 'trening' : undefined
}
