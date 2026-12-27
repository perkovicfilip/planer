import { store } from './store'
import { daysBetween, today } from './dates'
import { getSettings } from './logic'
import { balance, hasTransactions } from './finance'
import type { GoalData, SubjectData, WeightData } from './types'

export function latestWeight(): WeightData | undefined {
  return store
    .list<WeightData>('weight')
    .map((w) => w.data)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
}

export function espbStats() {
  const s = getSettings()
  const subjects = store.list<SubjectData>('subject').map((x) => x.data)
  const passed = subjects.filter((x) => x.status === 'polozen')
  const espb = s.baseEspb + passed.reduce((a, x) => a + (x.espb || 0), 0)
  const graded = passed.filter((x) => x.grade && x.grade >= 6)
  const sumBase = s.baseAverage !== null ? s.baseAverage * s.basePassed : 0
  const n = (s.baseAverage !== null ? s.basePassed : 0) + graded.length
  const avg = n > 0 ? (sumBase + graded.reduce((a, x) => a + (x.grade ?? 0), 0)) / n : null
  const remaining = subjects.filter((x) => x.status !== 'polozen')
  return {
    espb,
    total: s.totalEspb,
    passedCount: s.basePassed + passed.length,
    passedInApp: passed.length,
    remaining: remaining.length,
    remainingEspb: remaining.reduce((a, x) => a + (x.espb || 0), 0),
    average: avg,
  }
}

export function goalProgress(g: GoalData): { current: number | null; pct: number; text: string; unit: string } {
  let current: number | null = null
  let start = g.start ?? 0
  if (g.type === 'kg') {
    const w = latestWeight()
    current = w?.kg ?? null
    if (g.start === undefined) {
      start = bulkStartWeight()?.kg ?? current ?? 0
    }
  } else if (g.type === 'espb') {
    current = espbStats().espb
    start = 0
  } else if (g.type === 'predmeti') {
    current = espbStats().passedInApp
  } else if (g.type === 'novac' && !g.manual && (hasTransactions() || getSettings().balanceStart)) {
    current = balance()
  } else {
    current = g.current ?? 0
  }
  const unit = g.unit ?? (g.type === 'kg' ? 'kg' : g.type === 'espb' ? 'ESPB' : g.type === 'novac' ? 'din' : '')
  if (current === null) return { current, pct: 0, text: `cilj ${fmt(g.target)} ${unit}`, unit }
  const span = g.target - start
  const pct = span === 0 ? 100 : Math.max(0, Math.min(100, ((current - start) / span) * 100))
  return { current, pct, text: `${fmt(current)} / ${fmt(g.target)} ${unit}`.trim(), unit }
}

/** Naziv bez „do 31.12.2027.“ na kraju; taj datum postaje rok (ako je upisan u naziv). */
export function goalLabel(g: GoalData): { title: string; deadline?: string } {
  const m = g.title.match(/\s+do\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\.?\s*$/i)
  if (m && m.index !== undefined) {
    const p = (x: string) => x.padStart(2, '0')
    return { title: g.title.slice(0, m.index).trim(), deadline: `${m[3]}-${p(m[2])}-${p(m[1])}` }
  }
  // „… JUL“ na kraju naziva → kraj tog meseca
  const words = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar']
  const last = g.title.trim().toLowerCase().replace(/\.$/, '').split(/\s+/).pop() ?? ''
  const mi = words.findIndex((w) => last === w || last === w.slice(0, 3) || last === w + 'a' || (w.endsWith('ar') && last === w.slice(0, -2) + 'ra'))
  if (mi >= 0) {
    const t = today()
    let y = g.deadline ? Number(g.deadline.slice(0, 4)) : Number(t.slice(0, 4))
    const end = (yy: number) => `${yy}-${String(mi + 1).padStart(2, '0')}-${String(new Date(yy, mi + 1, 0).getDate()).padStart(2, '0')}`
    if (!g.deadline && end(y) < t) y += 1
    return { title: g.title, deadline: end(y) }
  }
  return { title: g.title, deadline: g.deadline }
}

/** Brojač dana uz cilj: koliko dana traje trenutni niz i rekord. */
export function counterState(g: GoalData): { label: string; days: number; best: number; started: boolean } | null {
  const c = g.counter
  if (!c) return null
  const t = today()
  const started = t >= c.start
  const days = started ? daysBetween(c.start, t) : 0
  return { label: c.label, days, best: Math.max(c.best, days), started }
}

export function resetCounter(id: string) {
  store.update<GoalData>(id, (d) => {
    if (!d.counter) return d
    const t = today()
    const days = t >= d.counter.start ? daysBetween(d.counter.start, t) : 0
    return { ...d, counter: { ...d.counter, best: Math.max(d.counter.best, days), start: t } }
  })
}

/** Da/ne cilj (npr. „Devojka“: 0 ili 1). */
export function isYesNo(g: GoalData) {
  return g.type === 'custom' && g.target === 1 && !g.unit
}

export function fmt(n: number) {
  return Number.isInteger(n) ? n.toLocaleString('sr-Latn-RS') : n.toLocaleString('sr-Latn-RS', { maximumFractionDigits: 1 })
}

/** ESPB položeni kroz aplikaciju (predmeti označeni kao položeni). */
export function espbInApp(): number {
  return store
    .list<SubjectData>('subject')
    .filter((x) => x.data.status === 'polozen')
    .reduce((a, x) => a + (x.data.espb || 0), 0)
}

/** Kilaža na dan početka (prvo merenje tog dana ili posle njega). */
export function bulkStartWeight(): WeightData | undefined {
  const from = getSettings().bulkStart || ''
  const all = store
    .list<WeightData>('weight')
    .map((x) => x.data)
    .sort((a, b) => a.date.localeCompare(b.date))
  return all.find((w) => w.date >= from) ?? undefined
}

/** Boja trake cilja: crvena na 0%, postepeno ka zelenoj na 100%. */
export function progressColor(pct: number): string {
  const p = Math.max(0, Math.min(100, pct)) / 100
  return `hsl(${Math.round(120 * p)} 70% 45%)`
}

/** Sledeći međucilj (prvi čiji datum nije prošao, ili koji još nije dostignut). */
export function nextMilestone(g: GoalData, current: number | null): { date: string; value: number } | null {
  const ms = [...(g.milestones ?? [])].sort((a, b) => a.date.localeCompare(b.date))
  const t = today()
  return ms.find((m) => m.date >= t && (current === null || current < m.value)) ?? ms.find((m) => m.date >= t) ?? null
}
