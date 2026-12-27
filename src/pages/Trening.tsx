import { useEffect, useState } from 'react'
import { Plus, Trash2, ArrowUp, ArrowDown, Check, Play } from 'lucide-react'
import { store, useKind, useVersion } from '../lib/store'
import type { ExerciseData, Item, LoggedSet, SessionData, WorkoutData } from '../lib/types'
import { fmtLong, fmtShort, today } from '../lib/dates'
import { GYM_PER_WEEK, chooseToday, lastLogged, nextWorkout, progressFor, saveSession, sessionOn, sessions, upperReps, weekCount } from '../lib/training'
import { habitStats, TARGET_PCT } from '../lib/habits'
import { Button, Card, Empty, Field, IconButton, LineChart, Modal, PageHeader, cx } from '../ui/kit'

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
  const [logging, setLogging] = useState<string | null>(null) // workoutId
  const [detail, setDetail] = useState<Item<SessionData> | null>(null)
  const gym = habitStats().find((s) => s.key === 'gym')
  const week = weekCount(date)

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
    <div className="md:flex md:flex-col md:flex-1 md:min-h-0">
      <PageHeader
        title="Trening"
        right={
          <Button className="hidden md:inline-flex" onClick={() => setEditing(true)}>
            Moji treninzi
          </Button>
        }
      />

      <div className="grid md:grid-cols-[1fr_300px] gap-4 mb-4">
        {/* Sledeći trening */}
        <Card className="p-4">
          {ws.length === 0 ? (
            <Empty>Napravi šablone (npr. Upper 1, Lower 1, Upper 2, Lower 2) u „Moji treninzi“.</Empty>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-xs uppercase tracking-wide text-ink-faint font-semibold">Sledeći trening</div>
                  <div className="text-2xl font-bold">{next?.data.name}</div>
                </div>
                <select
                  className="text-sm py-1"
                  value={next?.id ?? ''}
                  onChange={(e) => chooseToday(e.target.value)}
                  title="Promeni trening za danas"
                >
                  {ws.map((w) => (
                    <option key={w.id} value={w.id}>
                      Promeni: {w.data.name}
                    </option>
                  ))}
                </select>
              </div>
              {doneToday && (
                <div className="mt-2 text-sm text-emerald-600 font-semibold">
                  ✓ Danas urađeno: {doneToday.data.workoutId ? store.get<WorkoutData>(doneToday.data.workoutId)?.data.name : 'trening'} ({doneToday.data.mode === 'logged' ? 'beleženo' : 'brzo'})
                </div>
              )}
              <ul className="hidden md:block text-sm text-ink-soft mt-3 space-y-0.5">
                {next?.data.exercises.map((e, i) => (
                  <li key={i} className="flex justify-between max-w-md">
                    <span>{exName(e.exerciseId)}</span>
                    <span className="tabular text-ink-faint">
                      {e.sets} × {e.reps}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2 mt-4">
                <Button
                  className="py-2.5 px-4"
                  onClick={() => next && saveSession({ date, workoutId: next.id, mode: 'quick' })}
                  disabled={!next}
                >
                  <Check size={16} /> Uradio (brzo)
                </Button>
                <Button variant="primary" className="py-2.5 px-4" onClick={() => next && setLogging(next.id)} disabled={!next}>
                  <Play size={16} /> Započni i beleži
                </Button>
              </div>
            </>
          )}
        </Card>

        {/* Kvota */}
        <Card className="p-4">
          <div className="text-xs uppercase tracking-wide text-ink-faint font-semibold">Ova nedelja</div>
          <div className={cx('text-3xl font-bold tabular', week >= GYM_PER_WEEK && 'text-emerald-600')}>
            {week}/{GYM_PER_WEEK}
          </div>
          <div className="text-xs uppercase tracking-wide text-ink-faint font-semibold mt-3">2027</div>
          {gym && gym.started ? (
            <div className="tabular">
              <span className={cx('text-xl font-bold', gym.pct !== null && gym.pct >= TARGET_PCT && 'text-emerald-600')}>
                {gym.pct === null ? '—' : `${gym.pct}%`}
              </span>
              <span className="text-sm text-ink-faint">
                {' '}
                ({gym.done}/{gym.planned}) · cilj ≥{TARGET_PCT}%
              </span>
              <div className="text-xs text-ink-faint">
                godišnje {gym.year.done} od {gym.year.planned} (min. {gym.year.min})
              </div>
            </div>
          ) : (
            <div className="text-sm text-ink-faint">računa se od 1.1.2027</div>
          )}
        </Card>
      </div>

      {/* Istorija + napredak (laptop) */}
      <div className="hidden md:grid md:grid-cols-2 gap-4 md:flex-1 md:min-h-0">
        <History onOpen={setDetail} />
        <Progress />
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Moji treninzi" wide>
        <WorkoutsCard />
      </Modal>
      <LogSession workoutId={logging} onClose={() => setLogging(null)} />
      <SessionDetail item={detail} onClose={() => setDetail(null)} />
    </div>
  )
}

// ---------------- Istorija ----------------

function History({ onOpen }: { onOpen: (s: Item<SessionData>) => void }) {
  const list = sessions()
  return (
    <Card className="flex flex-col min-h-0">
      <div className="px-4 pt-3 pb-1 font-semibold">Istorija</div>
      <div className="px-4 pb-3 md:overflow-y-auto md:min-h-0">
        {list.length === 0 ? (
          <Empty>Još nema treninga.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((s) => {
              const w = s.data.workoutId ? store.get<WorkoutData>(s.data.workoutId) : undefined
              return (
                <li key={s.id}>
                  <button onClick={() => onOpen(s)} className="w-full flex items-center gap-3 py-2 text-left hover:bg-paper-sunk/50 rounded">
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
        )}
      </div>
    </Card>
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

// ---------------- Napredak ----------------

function Progress() {
  const exercises = useKind<ExerciseData>('exercise').sort((a, b) => a.data.name.localeCompare(b.data.name))
  const [ex, setEx] = useState('')
  const sel = ex || exercises[0]?.id || ''
  const pts = sel ? progressFor(sel) : []
  return (
    <Card className="p-4 flex flex-col min-h-0">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-semibold">Napredak</span>
        <select className="text-sm py-1 max-w-[60%]" value={sel} onChange={(e) => setEx(e.target.value)}>
          {exercises.map((e) => (
            <option key={e.id} value={e.id}>
              {e.data.name}
            </option>
          ))}
        </select>
      </div>
      <div className="text-xs text-ink-faint mb-2">Najveća težina po beleženom treningu</div>
      <LineChart points={pts.map((p) => ({ x: fmtShort(p.x), y: p.y }))} unit=" kg" height={180} />
    </Card>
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

