import { store } from './store'
import { addDays, today, weekday } from './dates'
import { getSettings, mealDayFor, totals } from './logic'
import { activitiesOn, isDone, listActivities } from './activities'
import type { HabitData } from './types'

/** Podrazumevani početak praćenja navika. */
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

export interface HabitStat {
  key: string
  name: string
  color?: string
  started: boolean
  done: number
  scheduled: number
  pct: number | null // null dok nema zakazanih dana
  year?: { done: number; planned: number; min: number }
}

/** Broji od start do danas; današnji dan ulazi samo ako je već urađen. */
function count(start: string, due: (d: string) => boolean, ok: (d: string) => boolean) {
  const t = today()
  let done = 0
  let scheduled = 0
  for (let d = start; d <= t; d = addDays(d, 1)) {
    if (!due(d)) continue
    const k = ok(d)
    if (d === t && !k) continue
    scheduled++
    if (k) done++
  }
  return { done, scheduled }
}

function stat(key: string, name: string, start: string, due: (d: string) => boolean, ok: (d: string) => boolean, color?: string): HabitStat {
  const started = today() >= start
  const { done, scheduled } = started ? count(start, due, ok) : { done: 0, scheduled: 0 }
  return { key, name, color, started, done, scheduled, pct: scheduled ? Math.round((done / scheduled) * 100) : null }
}

/** Sve navike za blok „Navike 2027“: navike, aktivnosti iz Treninga i kalorije. */
export function habitStats(): HabitStat[] {
  const out: HabitStat[] = []
  for (const h of store.list<HabitData>('habit').sort((a, b) => a.data.order - b.data.order)) {
    if (h.data.hidden) continue
    const d = h.data
    out.push(stat(h.id, d.alias || d.name, d.startDate ?? TRACK_START, (x) => d.days.includes(weekday(x)), (x) => d.doneDates.includes(x), d.color))
  }
  for (const a of listActivities()) {
    const s = stat(
      a.id,
      a.data.name,
      TRACK_START,
      (x) => activitiesOn(x).some((y) => y.id === a.id),
      (x) => isDone(x, a.id),
      a.data.color,
    )
    // godišnji plan po podrazumevanom rasporedu
    const y0 = TRACK_START
    const y1 = `${TRACK_START.slice(0, 4)}-12-31`
    let planned = 0
    for (let d = y0; d <= y1; d = addDays(d, 1)) if (a.data.days.includes(weekday(d))) planned++
    s.year = { done: s.done, planned, min: Math.ceil(planned * (TARGET_PCT / 100)) }
    out.push(s)
  }
  out.push(stat('kalorije', 'Kalorije', TRACK_START, () => true, caloriesOk))
  return out
}

/** Navike zakazane za dan (bez skrivenih) — za red „Navike danas“. */
export function habitsDue(date: string) {
  const wd = weekday(date)
  return store
    .list<HabitData>('habit')
    .filter((h) => !h.data.hidden && h.data.days.includes(wd))
    .sort((a, b) => a.data.order - b.data.order)
}
