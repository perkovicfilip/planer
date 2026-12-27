import { store } from './store'
import { addDays, today, weekday } from './dates'
import type { Item, LoggedSet, SessionData, WorkoutData } from './types'

export const GYM_PER_WEEK = 4

export function workouts(): Item<WorkoutData>[] {
  return store.list<WorkoutData>('workout').sort((a, b) => a.data.order - b.data.order)
}

/** Treninzi, najnoviji prvi. */
export function sessions(): Item<SessionData>[] {
  return store
    .list<SessionData>('session')
    .sort((a, b) => b.data.date.localeCompare(a.data.date) || b.updated_at.localeCompare(a.updated_at))
}

export function sessionDates(): Set<string> {
  return new Set(store.list<SessionData>('session').map((s) => s.data.date))
}

export function sessionOn(date: string) {
  return sessions().find((s) => s.data.date === date)
}

const CHOICE = 'trening-izbor'

/** Sledeći trening po rotaciji (ili onaj izabran za danas). */
export function nextWorkout(): Item<WorkoutData> | undefined {
  const ws = workouts()
  if (!ws.length) return undefined
  const choice = store.get<{ date: string; workoutId: string }>(CHOICE)
  if (choice && choice.data.date === today()) {
    const w = ws.find((x) => x.id === choice.data.workoutId)
    if (w) return w
  }
  const last = sessions().find((s) => s.data.workoutId && ws.some((w) => w.id === s.data.workoutId))
  if (!last) return ws[0]
  const i = ws.findIndex((w) => w.id === last.data.workoutId)
  return ws[(i + 1) % ws.length]
}

export function chooseToday(workoutId: string) {
  store.put('meta', { date: today(), workoutId }, CHOICE)
}

export function saveSession(data: SessionData) {
  store.put<SessionData>('session', data)
  const c = store.get(CHOICE)
  if (c) store.remove(CHOICE)
}

/** Poslednje BELEŽENE serije za vežbu (pre datuma). */
export function lastLogged(exerciseId: string, before = '9999'): LoggedSet[] {
  for (const s of sessions()) {
    if (s.data.mode !== 'logged' || s.data.date >= before) continue
    const list = (s.data.sets ?? []).filter((x) => x.exerciseId === exerciseId && (x.kg !== null || x.reps !== null))
    if (list.length) return list
  }
  return []
}

/** Najveća težina po beleženom treningu, za grafikon napretka. */
export function progressFor(exerciseId: string): { x: string; y: number }[] {
  return sessions()
    .filter((s) => s.data.mode === 'logged')
    .map((s) => {
      const kgs = (s.data.sets ?? []).filter((x) => x.exerciseId === exerciseId && x.kg !== null).map((x) => x.kg as number)
      return kgs.length ? { x: s.data.date, y: Math.max(...kgs) } : null
    })
    .filter((p): p is { x: string; y: number } => !!p)
    .reverse()
}

/** Gornja granica opsega ponavljanja („8-12“ → 12). */
export function upperReps(reps: string): number | null {
  const m = reps.match(/(\d+)\s*[-–]\s*(\d+)/)
  if (m) return Number(m[2])
  const n = Number(reps)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Broj treninga u tekućoj nedelji (pon–ned). */
export function weekCount(date = today()) {
  const ws = addDays(date, -weekday(date))
  return [...sessionDates()].filter((d) => d >= ws && d <= date).length
}
