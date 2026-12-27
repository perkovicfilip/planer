import { useEffect, useState } from 'react'
import { Plus, Trash2, ArrowUp, ArrowDown, Check, Play, TrendingUp } from 'lucide-react'
import { store, useKind, useVersion } from '../lib/store'
import type { ExerciseData, Item, LoggedSet, SessionData, WorkoutData } from '../lib/types'
import { fmtLong, fmtShort, today } from '../lib/dates'
import { GYM_PER_WEEK, chooseToday, lastLogged, nextWorkout, progressFor, saveSession, sessionOn, sessions, upperReps, weekCount } from '../lib/training'
import { TARGET_PCT, habitStat } from '../lib/habits'
import { Button, Card, Empty, Field, IconButton, LineChart, Modal, PageHeader, Segmented, cx } from '../ui/kit'

// ======================================================================
// Trening: rotacija šablona (U1 → L1 → U2 → L2…), brz ili beležen trening,
// istorija i napredak po vežbi.
// ======================================================================

export default function Trening() {
  useVersion()
  const ws = useKind<WorkoutData>('workout').sort((a, b) => a.data.order - b.data.order)
  const exercises = useKind<ExerciseData>('exercise')
  const exName = (id: string) => exercises.find((e) => e.id === id)?.data.name ?? '?'
  const next = nextWorkout()
  const date = today()
  const doneToday = sessionOn(date)
  const [editing, setEditing] = useState(false)
  const [overview, setOverview] = useState(false)
  const [logging, setLogging] = useState<string | null>(null) // workoutId
  const gym = habitStat('gym')
  const week = weekCount(date)
  const nextIdx = next ? ws.findIndex((w) => w.id === next.id) : -1
  const gymOk = gym?.pct != null && gym.pct >= TARGET_PCT

  // nastavi započet trening posle osvežavanja
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem('planer:trening-u-toku') || 'null')
      if (d && d.date === today()) setLogging(d.workoutId)
    } catch {
      /* nije bitno */
    }
  }, [])

  return (
    <div>
      <PageHeader
        title="Trening"
        right={
          <div className="hidden md:flex gap-2">
            <Button onClick={() => setOverview(true)}>
              <TrendingUp size={15} /> Napredak i istorija
            </Button>
            <Button onClick={() => setEditing(true)}>Moji treninzi</Button>
          </div>
        }
      />

      {/* tanak red: nedelja + 2027 */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm mb-3">
        <span className="flex items-center gap-2">
          <span className="text-ink-faint">Ova nedelja</span>
          <span className="tracking-[0.15em] text-base leading-none">
            {Array.from({ length: GYM_PER_WEEK }, (_, i) => (
              <span key={i} className={i < week ? 'text-emerald-500' : 'text-ink-faint/50'}>
                {i < week ? '●' : '○'}
              </span>
            ))}
          </span>
          <span className={cx('font-semibold tabular', week >= GYM_PER_WEEK && 'text-emerald-600')}>
            {week}/{GYM_PER_WEEK}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <span className="text-ink-faint">2027</span>
          {gym?.started ? (
            <>
              <span className={cx('font-semibold tabular', gymOk ? 'text-emerald-600' : 'text-rose-600')}>
                {gym.pct ?? 0}%{gymOk && ' ✓'}
              </span>
              <span className="text-ink-faint tabular">
                ({gym.done}/{gym.planned}) · cilj ≥{TARGET_PCT}%
              </span>
            </>
          ) : (
            <span className="text-ink-faint">od 1.1.</span>
          )}
        </span>
      </div>

      <Card className="p-4 max-w-3xl">
        {ws.length === 0 || !next ? (
          <Empty>Napravi šablone (npr. Upper 1, Lower 1, Upper 2, Lower 2) u „Moji treninzi“.</Empty>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-xs uppercase tracking-wide text-ink-faint font-semibold">Sledeći:</span>
              <span className="text-xl font-bold">{next.data.name}</span>
              <label className="ml-auto text-sm text-accent cursor-pointer relative">
                promeni
                <select
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  value={next.id}
                  onChange={(e) => chooseToday(e.target.value)}
                  title="Izaberi drugi trening za danas"
                >
                  {ws.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.data.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {/* rotacija */}
            <div className="flex flex-wrap items-center gap-1 text-xs text-ink-faint mt-1">
              {ws.map((w, i) => (
                <span key={w.id} className="flex items-center gap-1">
                  {i > 0 && <span>→</span>}
                  <span className={cx(i === nextIdx && 'text-accent font-semibold', i < nextIdx && 'text-ink-soft')}>
                    {short(w.data.name)}
                    {i < nextIdx ? ' ✓' : i === nextIdx ? ' ●' : ''}
                  </span>
                </span>
              ))}
            </div>
            {doneToday && (
              <div className="mt-2 text-sm text-emerald-600 font-semibold">
                ✓ Danas urađeno: {doneToday.data.workoutId ? store.get<WorkoutData>(doneToday.data.workoutId)?.data.name : 'trening'} (
                {doneToday.data.mode === 'logged' ? 'beleženo' : 'brzo'})
              </div>
            )}

            {/* vežbe */}
            <ul className="mt-3 divide-y divide-line text-sm">
              {next.data.exercises.map((e, i) => {
                const last = lastLogged(e.exerciseId)
                const top = last.reduce<LoggedSet | null>((b, x) => (b === null || (x.kg ?? 0) > (b.kg ?? 0) ? x : b), null)
                const up = upperReps(e.reps)
                const reached = up !== null && last.length > 0 && last.every((x) => (x.reps ?? 0) >= up)
                return (
                  <li key={i} className="flex flex-wrap items-baseline gap-x-2 py-1.5">
                    <span className="font-medium w-full sm:w-auto sm:flex-1 min-w-0 truncate">{exName(e.exerciseId)}</span>
                    <span className="tabular text-ink-faint whitespace-nowrap">
                      {e.sets} × {e.reps}
                    </span>
                    <span className="tabular text-ink-soft whitespace-nowrap ml-auto sm:w-40 text-right">
                      {top ? `prošli: ${top.kg ?? '–'} kg × ${top.reps ?? '–'}` : <span className="text-ink-faint">prošli: —</span>}
                      {reached && (
                        <span className="text-emerald-600 font-bold ml-1" title="Prošli put dostignuta gornja granica — dodaj težinu">
                          ↑
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>

            <div className="flex flex-wrap gap-2 mt-4">
              <Button className="py-2.5 px-4" onClick={() => saveSession({ date, workoutId: next.id, mode: 'quick' })}>
                <Check size={16} /> Uradio (brzo)
              </Button>
              <Button variant="primary" className="py-2.5 px-4" onClick={() => setLogging(next.id)}>
                <Play size={16} /> Započni i beleži
              </Button>
            </div>
          </>
        )}
      </Card>

      <Modal open={editing} onClose={() => setEditing(false)} title="Moji treninzi" wide>
        <WorkoutsCard />
      </Modal>
      <Overview open={overview} onClose={() => setOverview(false)} />
      <LogSession workoutId={logging} onClose={() => setLogging(null)} />
    </div>
  )
}

/** „Upper 1“ → „U1“, „Lower A“ → „LA“. */
function short(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length < 2) return name
  return parts.map((p) => (/^\d+$/.test(p) || p.length === 1 ? p : p[0].toUpperCase())).join('')
}

// ---------------- Napredak i istorija (prozor) ----------------

function Overview({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<'napredak' | 'istorija'>('napredak')
  const [detail, setDetail] = useState<Item<SessionData> | null>(null)
  if (!open) return null
  return (
    <>
      <Modal open onClose={onClose} title="Napredak i istorija" wide tall>
        <div className="mb-3">
          <Segmented<'napredak' | 'istorija'>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'napredak', label: 'Napredak' },
              { value: 'istorija', label: 'Istorija' },
            ]}
          />
        </div>
        {tab === 'napredak' ? <ProgressList /> : <History onOpen={setDetail} />}
      </Modal>
      <SessionDetail item={detail} onClose={() => setDetail(null)} />
    </>
  )
}

function History({ onOpen }: { onOpen: (s: Item<SessionData>) => void }) {
  const list = sessions()
  if (list.length === 0) return <Empty>Još nema treninga.</Empty>
  return (
    <ul className="divide-y divide-line">
      {list.map((s) => {
        const w = s.data.workoutId ? store.get<WorkoutData>(s.data.workoutId) : undefined
        return (
          <li key={s.id}>
            <button onClick={() => onOpen(s)} className="w-full flex items-center gap-3 py-2 px-1 text-left hover:bg-paper-sunk/50 rounded">
              <span className="text-sm text-ink-soft w-32 shrink-0">{fmtShort(s.data.date)}</span>
              <span className="flex-1 font-medium truncate">{w?.data.name ?? 'Trening'}</span>
              <span className={cx('text-xs px-2 py-0.5 rounded-full', s.data.mode === 'logged' ? 'bg-accent/15 text-accent' : 'bg-paper-sunk text-ink-faint')}>
                {s.data.mode === 'logged' ? 'beleženo' : 'brzo'}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function SessionDetail({ item, onClose }: { item: Item<SessionData> | null; onClose: () => void }) {
  const exercises = useKind<ExerciseData>('exercise')
  const exName = (id: string) => exercises.find((e) => e.id === id)?.data.name ?? '?'
  if (!item) return null
  const w = item.data.workoutId ? store.get<WorkoutData>(item.data.workoutId) : undefined
  const byEx = new Map<string, LoggedSet[]>()
  for (const s of item.data.sets ?? []) byEx.set(s.exerciseId, [...(byEx.get(s.exerciseId) ?? []), s])
  return (
    <Modal
      open
      onClose={onClose}
      title={`${w?.data.name ?? 'Trening'} · ${fmtLong(item.data.date)}`}
      footer={
        <Button
          variant="ghost"
          className="mr-auto text-rose-600"
          onClick={() => {
            if (confirm('Obrisati ovaj trening iz istorije?')) {
              store.remove(item.id)
              onClose()
            }
          }}
        >
          <Trash2 size={15} /> Obriši
        </Button>
      }
    >
      {item.data.mode === 'quick' ? (
        <p className="text-ink-soft">Brzo zabeležen trening, bez serija.</p>
      ) : (
        <div className="space-y-3">
          {[...byEx.entries()].map(([id, sets]) => (
            <div key={id}>
              <div className="font-semibold">{exName(id)}</div>
              <div className="text-sm text-ink-soft tabular">{sets.map((s) => `${s.kg ?? '–'} kg × ${s.reps ?? '–'}`).join(', ')}</div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}

function Sparkline({ pts }: { pts: number[] }) {
  if (pts.length < 2) return <svg width="90" height="24" />
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const r = max - min || 1
  const d = pts.map((y, i) => `${(i / (pts.length - 1)) * 88 + 1},${22 - ((y - min) / r) * 20}`).join(' ')
  return (
    <svg width="90" height="24" className="shrink-0">
      <polyline points={d} fill="none" stroke="rgb(var(--accent))" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

const fmtKg = (n: number) => n.toLocaleString('sr-RS', { maximumFractionDigits: 1 })
const dm = (iso: string) => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.`

function ProgressList() {
  const exercises = useKind<ExerciseData>('exercise').sort((a, b) => a.data.name.localeCompare(b.data.name, 'sr'))
  const [sel, setSel] = useState<string | null>(null)
  const rows = exercises.map((e) => ({ e, pts: progressFor(e.id) }))
  const chosen = sel ? rows.find((r) => r.e.id === sel) : undefined
  if (chosen)
    return (
      <div>
        <button className="text-sm text-accent mb-2" onClick={() => setSel(null)}>
          ← Sve vežbe
        </button>
        <div className="font-semibold text-lg mb-1">{chosen.e.data.name}</div>
        <div className="text-xs text-ink-faint mb-3">Najveća težina po beleženom treningu</div>
        <LineChart points={chosen.pts.map((p) => ({ x: fmtShort(p.x), y: p.y }))} unit=" kg" height={260} />
      </div>
    )
  if (rows.length === 0) return <Empty>Nema vežbi.</Empty>
  return (
    <ul className="divide-y divide-line">
      {rows.map(({ e, pts }) => {
        const first = pts[0]
        const last = pts[pts.length - 1]
        const diff = first && last ? last.y - first.y : 0
        return (
          <li key={e.id}>
            <button onClick={() => setSel(e.id)} className="w-full flex items-center gap-3 py-2 px-1 text-left hover:bg-paper-sunk/50 rounded">
              <span className="flex-1 min-w-0 font-medium truncate">{e.data.name}</span>
              {first ? (
                <>
                  <span className="tabular text-sm text-ink-soft whitespace-nowrap">
                    {fmtKg(first.y)} → <b className="text-ink">{fmtKg(last.y)} kg</b>
                  </span>
                  <span
                    className={cx(
                      'tabular text-sm w-32 text-right whitespace-nowrap',
                      diff > 0 ? 'text-emerald-600' : diff < 0 ? 'text-rose-600' : 'text-ink-faint',
                    )}
                  >
                    {diff > 0 ? '+' : ''}
                    {fmtKg(diff)} kg od {dm(first.x)}
                  </span>
                  <Sparkline pts={pts.map((p) => p.y)} />
                </>
              ) : (
                <span className="text-sm text-ink-faint">nema beleženih</span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// ---------------- Beleženje treninga ----------------

type Draft = { date: string; workoutId: string; sets: Record<number, { kg: string; reps: string }[]> }

function LogSession({ workoutId, onClose }: { workoutId: string | null; onClose: () => void }) {
  const w = workoutId ? store.get<WorkoutData>(workoutId) : undefined
  const exercises = useKind<ExerciseData>('exercise')
  const exName = (id: string) => exercises.find((e) => e.id === id)?.data.name ?? '?'
  const [draft, setDraft] = useState<Draft | null>(null)

  useEffect(() => {
    if (!w) {
      setDraft(null)
      return
    }
    let saved: Draft | null = null
    try {
      saved = JSON.parse(localStorage.getItem('planer:trening-u-toku') || 'null')
    } catch {
      saved = null
    }
    if (saved && saved.workoutId === w.id && saved.date === today()) setDraft(saved)
    else
      setDraft({
        date: today(),
        workoutId: w.id,
        sets: Object.fromEntries(w.data.exercises.map((e, i) => [i, Array.from({ length: e.sets }, () => ({ kg: '', reps: '' }))])),
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workoutId])

  useEffect(() => {
    if (!draft) return
    try {
      localStorage.setItem('planer:trening-u-toku', JSON.stringify(draft))
    } catch {
      /* nije bitno */
    }
  }, [draft])

  if (!w || !draft) return null

  const setCell = (i: number, j: number, k: 'kg' | 'reps', v: string) =>
    setDraft((d) => d && { ...d, sets: { ...d.sets, [i]: d.sets[i].map((s, jj) => (jj === j ? { ...s, [k]: v } : s)) } })
  const sameAsLast = (i: number, exId: string) => {
    const last = lastLogged(exId)
    if (!last.length) return
    setDraft((d) => d && { ...d, sets: { ...d.sets, [i]: d.sets[i].map((s, j) => { const l = last[Math.min(j, last.length - 1)]; return { kg: l.kg === null ? '' : String(l.kg), reps: l.reps === null ? '' : String(l.reps) } }) } })
  }
  const clearDraft = () => {
    try {
      localStorage.removeItem('planer:trening-u-toku')
    } catch {
      /* nije bitno */
    }
  }
  const finish = () => {
    const sets: LoggedSet[] = []
    w.data.exercises.forEach((e, i) => {
      for (const s of draft.sets[i] ?? []) {
        const kg = s.kg.trim() === '' ? null : Number(s.kg.replace(',', '.'))
        const reps = s.reps.trim() === '' ? null : Number(s.reps)
        if (kg !== null || reps !== null) sets.push({ exerciseId: e.exerciseId, kg, reps })
      }
    })
    saveSession({ date: draft.date, workoutId: w.id, mode: 'logged', sets })
    clearDraft()
    onClose()
  }
  const cancel = () => {
    if (!confirm('Prekinuti trening bez čuvanja?')) return
    clearDraft()
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={w.data.name}
      wide
      tall
      footer={
        <>
          <Button variant="ghost" className="mr-auto" onClick={cancel}>
            Prekini
          </Button>
          <Button variant="primary" className="py-2.5 px-5" onClick={finish}>
            <Check size={16} /> Završi trening
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {w.data.exercises.map((e, i) => {
          const last = lastLogged(e.exerciseId)
          const top = upperReps(e.reps)
          const rows = draft.sets[i] ?? []
          const allTop = top !== null && rows.length > 0 && rows.every((r) => Number(r.reps) >= top)
          return (
            <div key={i} className="border-b border-line pb-4 last:border-0">
              <div className="flex items-baseline justify-between gap-2">
                <div className="font-semibold text-lg">{exName(e.exerciseId)}</div>
                <div className="text-sm text-ink-faint tabular">
                  {e.sets} × {e.reps}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft mt-0.5">
                <span>Prošli put: {last.length ? last.map((s) => `${s.kg ?? '–'} kg × ${s.reps ?? '–'}`).join(', ') : '—'}</span>
                {last.length > 0 && (
                  <button className="text-accent text-sm" onClick={() => sameAsLast(i, e.exerciseId)}>
                    Isto kao prošli put
                  </button>
                )}
              </div>
              <div className="mt-2 space-y-1.5">
                {rows.map((r, j) => (
                  <div key={j} className="flex items-center gap-2">
                    <span className="w-6 text-sm text-ink-faint tabular">{j + 1}.</span>
                    <input inputMode="decimal" className="w-24 tabular" placeholder="kg" value={r.kg} onChange={(ev) => setCell(i, j, 'kg', ev.target.value)} />
                    <span className="text-ink-faint">×</span>
                    <input inputMode="numeric" className="w-20 tabular" placeholder="pon." value={r.reps} onChange={(ev) => setCell(i, j, 'reps', ev.target.value)} />
                  </div>
                ))}
              </div>
              {allTop && <div className="mt-2 text-sm font-semibold text-emerald-600">Sledeći put dodaj težinu ↑</div>}
            </div>
          )
        })}
      </div>
    </Modal>
  )
}

// ---------------- Šabloni ----------------

function WorkoutsCard() {
  const ws = useKind<WorkoutData>('workout').sort((a, b) => a.data.order - b.data.order)
  const exercises = useKind<ExerciseData>('exercise')
  const exName = (id: string) => exercises.find((e) => e.id === id)?.data.name ?? '?'
  const [edit, setEdit] = useState<string | 'new' | null>(null)
  const move = (i: number, dir: number) => {
    const j = i + dir
    if (j < 0 || j >= ws.length) return
    store.update<WorkoutData>(ws[i].id, (d) => ({ ...d, order: ws[j].data.order }))
    store.update<WorkoutData>(ws[j].id, (d) => ({ ...d, order: ws[i].data.order }))
  }
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm text-ink-faint">Redosled = rotacija (prvi → drugi → … → opet prvi).</div>
        <Button variant="primary" onClick={() => setEdit('new')}>
          <Plus size={15} /> Trening
        </Button>
      </div>
      {ws.length === 0 && <Empty>Napravi npr. Upper 1, Lower 1, Upper 2, Lower 2.</Empty>}
      <div className="grid sm:grid-cols-2 gap-2">
        {ws.map((w, i) => (
          <div key={w.id} className="rounded-lg border border-line p-2.5">
            <div className="flex items-center gap-1 mb-1">
              <span className="text-xs text-ink-faint tabular w-5">{i + 1}.</span>
              <button className="font-medium flex-1 text-left hover:underline" onClick={() => setEdit(w.id)}>
                {w.data.name}
              </button>
              <IconButton title="Gore" onClick={() => move(i, -1)} className="w-6 h-6">
                <ArrowUp size={13} />
              </IconButton>
              <IconButton title="Dole" onClick={() => move(i, 1)} className="w-6 h-6">
                <ArrowDown size={13} />
              </IconButton>
            </div>
            <ul className="text-xs text-ink-soft space-y-0.5">
              {w.data.exercises.map((e, k) => (
                <li key={k} className="flex justify-between gap-2">
                  <span className="truncate">{exName(e.exerciseId)}</span>
                  <span className="tabular text-ink-faint shrink-0">
                    {e.sets}×{e.reps}
                  </span>
                </li>
              ))}
              {w.data.exercises.length === 0 && <li className="text-ink-faint">bez vežbi</li>}
            </ul>
          </div>
        ))}
      </div>
      <WorkoutEditor id={edit} onClose={() => setEdit(null)} count={ws.length} />
    </div>
  )
}

function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const exercises = useKind<ExerciseData>('exercise').sort((a, b) => a.data.name.localeCompare(b.data.name))
  const [name, setName] = useState('')
  const [q, setQ] = useState('')
  const list = exercises.filter((e) => e.data.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <Modal open={open} onClose={onClose} title="Izaberi vežbu">
      <input className="w-full mb-3" placeholder="Pretraži…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="max-h-64 overflow-y-auto -mx-2 mb-4">
        {list.map((e) => (
          <button key={e.id} onClick={() => onPick(e.id)} className="w-full text-left px-2 py-2 rounded-lg hover:bg-paper-sunk">
            {e.data.name}
            {e.data.muscle && <span className="text-xs text-ink-faint"> · {e.data.muscle}</span>}
          </button>
        ))}
        {list.length === 0 && <div className="text-sm text-ink-faint px-2">Nema vežbi.</div>}
      </div>
      <div className="flex gap-2 border-t border-line pt-3">
        <input className="flex-1" placeholder="Nova vežba" value={name} onChange={(e) => setName(e.target.value)} />
        <Button
          variant="primary"
          disabled={!name.trim()}
          onClick={() => {
            const id = store.put<ExerciseData>('exercise', { name: name.trim() })
            setName('')
            onPick(id)
          }}
        >
          Dodaj
        </Button>
      </div>
    </Modal>
  )
}


function WorkoutEditor({ id, onClose, count }: { id: string | 'new' | null; onClose: () => void; count: number }) {
  const existing = id && id !== 'new' ? store.get<WorkoutData>(id) : undefined
  const exercises = useKind<ExerciseData>('exercise')
  const exName = (eid: string) => exercises.find((e) => e.id === eid)?.data.name ?? '?'
  const [d, setD] = useState<WorkoutData>({ name: '', exercises: [], order: count + 1 })
  const [last, setLast] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  if (id !== last) {
    setLast(id)
    setD(existing?.data ?? { name: '', exercises: [], order: count + 1 })
  }
  const move = (i: number, dir: number) =>
    setD((x) => {
      const a = [...x.exercises]
      const j = i + dir
      if (j < 0 || j >= a.length) return x
      ;[a[i], a[j]] = [a[j], a[i]]
      return { ...x, exercises: a }
    })
  return (
    <Modal
      open={!!id}
      onClose={onClose}
      title={existing ? 'Izmeni trening' : 'Novi trening'}
      footer={
        <>
          {existing && (
            <Button
              variant="ghost"
              className="mr-auto text-rose-600"
              onClick={() => {
                if (confirm('Obrisati trening?')) {
                  store.remove(existing.id)
                  onClose()
                }
              }}
            >
              Obriši
            </Button>
          )}
          <Button
            variant="primary"
            disabled={!d.name.trim()}
            onClick={() => {
              if (existing) store.update<WorkoutData>(existing.id, () => d)
              else store.put<WorkoutData>('workout', d)
              onClose()
            }}
          >
            Sačuvaj
          </Button>
        </>
      }
    >
      <Field label="Naziv">
        <input className="w-full" placeholder="npr. Upper A" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
      </Field>
      <div className="space-y-2 mb-3">
        {d.exercises.map((e, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="flex-1 text-sm truncate">{exName(e.exerciseId)}</span>
            <input
              type="number"
              className="w-14 py-1 text-sm"
              value={e.sets}
              onChange={(ev) => setD({ ...d, exercises: d.exercises.map((x, j) => (j === i ? { ...x, sets: Number(ev.target.value) } : x)) })}
            />
            <span className="text-ink-faint text-sm">×</span>
            <input
              className="w-16 py-1 text-sm"
              value={e.reps}
              onChange={(ev) => setD({ ...d, exercises: d.exercises.map((x, j) => (j === i ? { ...x, reps: ev.target.value } : x)) })}
            />
            <IconButton title="Gore" onClick={() => move(i, -1)}>
              <ArrowUp size={14} />
            </IconButton>
            <IconButton title="Dole" onClick={() => move(i, 1)}>
              <ArrowDown size={14} />
            </IconButton>
            <IconButton title="Ukloni" onClick={() => setD({ ...d, exercises: d.exercises.filter((_, j) => j !== i) })}>
              <Trash2 size={14} />
            </IconButton>
          </div>
        ))}
      </div>
      <Button onClick={() => setPicking(true)}>
        <Plus size={15} /> Dodaj vežbu
      </Button>
      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(eid) => {
          setD((x) => ({ ...x, exercises: [...x.exercises, { exerciseId: eid, sets: 3, reps: '8-12' }] }))
          setPicking(false)
        }}
      />
    </Modal>
  )
}

// ---------------- Napredak ----------------

