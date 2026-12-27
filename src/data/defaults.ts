import { store } from '../lib/store'
import type { Category, HabitData, WeekPlanData } from '../lib/types'

// Osnovne kategorije i navike koje se prave pri prvom pokretanju.
// Sve se posle menja u aplikaciji.

export const PALETTE = [
  '#e11d48', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e',
  '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#78716c', '#334155',
]

export const DEFAULT_CATEGORIES: Category[] = [
  { name: 'Posao', color: '#78716c', group: 'posao', order: 1 },
  { name: 'Učenje', color: '#6366f1', group: 'fakultet', order: 2 },
  { name: 'Sport', color: '#10b981', group: 'sport', order: 3 },
  { name: 'Lično', color: '#9ca3af', group: 'licno', order: 4 },
  { name: 'Rođendan', color: '#f97316', group: 'licno', order: 5 },
]

export const DEFAULT_HABITS: HabitData[] = []

export const DEFAULT_WEEKPLAN: WeekPlanData = {
  days: Array.from({ length: 7 }, () => ({ activity: 'odmor' as const, time: '06:00', duration: 60 })),
}

/** Ako je baza prazna (prvi put), ubaci osnovne kategorije. */
export function ensureDefaults() {
  // samo kad znamo pravo stanje baze (da ne napravimo duplikate dok smo offline)
  if (store.status !== 'sinhronizovano' && store.status !== 'lokalno') return
  const marker = store.get('setup-done')
  if (marker) return
  if (store.list('category').length === 0) {
    store.bulk(DEFAULT_CATEGORIES.map((c) => ({ kind: 'category' as const, data: c })))
  }
  store.put('meta', { setupDone: true }, 'setup-done')
}

/** Jednokratno: da/ne ciljevi dobijaju brojač dana „Fokus“ od 1. januara 2027. */
export function ensureGoalCounters() {
  if (store.status !== 'sinhronizovano' && store.status !== 'lokalno') return
  if (store.get('brojac-1')) return
  type G = { type: string; target: number; unit?: string; counter?: unknown }
  for (const g of store.list<G>('goal')) {
    if (g.data.type === 'custom' && g.data.target === 1 && !g.data.unit && !g.data.counter)
      store.update<G>(g.id, (d) => ({ ...d, counter: { label: 'Fokus', start: '2027-01-01', best: 0 } }))
  }
  store.put('meta', { done: true }, 'brojac-1')
}

/** Jednokratno: događaj „Lično“ u neutralnoj sivoj boji (napravi ga ako ne postoji). */
export function ensureLicno() {
  if (store.status !== 'sinhronizovano' && store.status !== 'lokalno') return
  if (store.get('licno-1')) return
  const c = store.list<Category>('category').find((x) => ['lično', 'licno'].includes(x.data.name.trim().toLowerCase()))
  if (c) store.update<Category>(c.id, (d) => ({ ...d, name: 'Lično', color: '#9ca3af' }))
  else store.put<Category>('category', { name: 'Lično', color: '#9ca3af', group: 'licno', order: 0 })
  store.put('meta', { done: true }, 'licno-1')
}

/** Jednokratno: ukloni karticu MASTER koju je napravila prethodna verzija. */
export function ensureGoalsCleanup() {
  if (store.status !== 'sinhronizovano' && store.status !== 'lokalno') return
  if (store.get('ciljevi-cleanup-1')) return
  type G = { title: string; target: number; deadline?: string }
  for (const g of store.list<G>('goal')) if (g.data.title === 'MASTER' && g.data.target === 1 && g.data.deadline === '2027-10-01') store.remove(g.id)
  store.put('meta', { done: true }, 'ciljevi-cleanup-1')
}

/** Jednokratno: brojači na ciljevima kreću od 1.1.2027 (i rekord se broji od tada). */
export function ensureCounterStart() {
  if (store.status !== 'sinhronizovano' && store.status !== 'lokalno') return
  if (store.get('brojac-start-1')) return
  type G = { counter?: { label: string; start: string; best: number } }
  for (const g of store.list<G>('goal'))
    if (g.data.counter && g.data.counter.start < '2027-01-01')
      store.update<G>(g.id, (d) => ({ ...d, counter: { ...d.counter!, start: '2027-01-01', best: 0 } }))
  store.put('meta', { done: true }, 'brojac-start-1')
}
