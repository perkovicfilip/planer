import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, History, Plus, Star, Trash2, Pencil, Search, GripVertical } from 'lucide-react'
import { store, uid, useKind, useVersion } from '../lib/store'
import type { FoodData, GoalData, Meal, MealDayData, MealSlot, MealTemplateData, WeightData } from '../lib/types'
import { addDays, fmtLong, fmtShort, relDay, timeOf, today, fromMin } from '../lib/dates'
import {
  ensureMealDay,
  expectedTimes,
  fmtTime,
  mealDayFor,
  mealRemindAt,
  planFor,
  setMealEaten,
  markMealEaten,
  totals,
  useSettings,
  useWeekPlan,
} from '../lib/logic'
import { go } from '../lib/router'
import { TARGET_PCT, habitStat } from '../lib/habits'
import { Button, Card, CheckCircle, Empty, Field, IconButton, Modal, PageHeader, SectionTitle, Segmented, cx } from '../ui/kit'
import { WeightChart } from '../ui/WeightChart'
import { bulkStartWeight } from '../lib/goals'

type Tab = 'plan' | 'lista' | 'kilaza'

export default function Ishrana({ param }: { param?: string }) {
  const tab: Tab = param === 'lista' ? param : param === 'kilaza' ? 'kilaza' : 'plan'
  const date = param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : today()
  return (
    <div className="md:flex md:flex-col md:flex-1 md:min-h-0">
      <PageHeader
        title="Ishrana"
        right={
          <Segmented<Tab>
            value={tab}
            onChange={(v) => go('ishrana', v === 'plan' ? undefined : v)}
            options={[
              { value: 'plan', label: 'Plan' },
              { value: 'lista', label: 'Obroci' },
            ]}
          />
        }
      />
      {tab === 'plan' && <Plan date={date} />}
      {tab === 'lista' && <FoodLibrary />}
      {tab === 'kilaza' && <Weight />}
    </div>
  )
}

function KcalYear() {
  useVersion()
  const s = habitStat('kalorije')
  if (!s) return null
  const ok = s.pct !== null && s.pct >= TARGET_PCT
  return (
    <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-baseline gap-x-2 text-sm">
      <span className="text-ink-soft">2027: kalorije ispunjene</span>
      {!s.started ? (
        <span className="text-ink-faint">računa se od 1.1.</span>
      ) : (
        <>
          <span className={cx('font-semibold tabular', ok ? 'text-emerald-600' : 'text-rose-600')}>
            {ok && '✓ '}
            {s.pct ?? 0}% dana
          </span>
          <span className="text-ink-faint tabular">
            ({s.done}/{s.planned}) · cilj ≥{TARGET_PCT}%
          </span>
        </>
      )}
    </div>
  )
}

/** Traka sa dva sloja: puna = pojedeno, šrafirano = isplanirano a nepojedeno. */
function GoalBar({ label, unit, eaten, planned, goal }: { label: string; unit: string; eaten: number; planned: number; goal: number }) {
  const max = Math.max(goal, planned, 1)
  const color = goalColor(eaten / Math.max(goal, 1))
  const eatenW = (Math.min(eaten, max) / max) * 100
  const planW = (Math.max(0, Math.min(planned, max) - Math.min(eaten, max)) / max) * 100
  const missing = goal - planned
  return (
    <Card className="p-3">
      <div className="flex justify-between items-baseline">
        <span className="text-sm">{label}</span>
        <span className="text-lg font-semibold tabular">
          {eaten} <span className="text-sm text-ink-faint font-normal">/ {goal}{unit}</span>
        </span>
      </div>
      <div className="relative h-3 rounded-full bg-paper-sunk overflow-hidden mt-2">
        <div className="absolute inset-y-0 left-0 rounded-l-full" style={{ width: `${eatenW}%`, background: color }} />
        <div
          className="absolute inset-y-0"
          style={{
            left: `${eatenW}%`,
            width: `${planW}%`,
            background: `repeating-linear-gradient(135deg, color-mix(in srgb, ${color} 55%, transparent) 0 5px, color-mix(in srgb, ${color} 18%, transparent) 5px 10px)`,
          }}
        />
        {goal < max && <div className="absolute inset-y-0 w-0.5 bg-ink/60" style={{ left: `${(goal / max) * 100}%` }} />}
      </div>
      <div className="text-xs mt-1.5 tabular">
        {missing <= goal * 0.05 ? (
          <span className="text-emerald-600 font-medium">
            plan {planned}
            {unit} — pogađa cilj ✓
          </span>
        ) : (
          <span className="text-ink-faint">
            plan {planned}
            {unit} (fali {missing}
            {unit})
          </span>
        )}
      </div>
    </Card>
  )
}

// ---------------- Plan dana ----------------

function Plan({ date }: { date: string }) {
  useVersion()
  const [settings] = useSettings()
  const [plan] = useWeekPlan()
  const md = mealDayFor(date)
  const meals = md?.data.meals ?? []
  const eaten = totals(meals)
  const planned = totals(meals, false)
  const exp = expectedTimes(date, meals, settings, plan)
  const day = planFor(date, plan)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Meal | null>(null)
  const [history, setHistory] = useState(false)
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const templates = useKind<MealTemplateData>('mealtemplate').sort((a, b) => a.data.name.localeCompare(b.data.name, 'sr'))

  const updateMeals = (fn: (m: Meal[]) => Meal[]) => {
    const id = ensureMealDay(date)
    store.update<MealDayData>(id, (d) => ({ ...d, meals: fn(d.meals) }))
  }
  const moveTo = (from: number, to: number) =>
    updateMeals((m) => {
      const a = [...m]
      const [x] = a.splice(from, 1)
      a.splice(to, 0, x)
      return a
    })
  const loadMeals = (src: { foodId?: string; name: string; kcal: number; protein: number; time?: string }[]) => {
    if (!src.length) return
    if (meals.length && !confirm('Zameniti postojeće obroke za ovaj dan?')) return
    updateMeals(() => src.map((m) => ({ id: uid(), foodId: m.foodId, name: m.name, kcal: m.kcal, protein: m.protein, slot: null, time: m.time })))
  }
  const yesterday = mealDayFor(addDays(date, -1))?.data.meals ?? []
  const onTemplate = (v: string) => {
    if (v === '__save') {
      const name = prompt('Ime šablona (npr. „Standardni dan“):')?.trim()
      if (!name || !meals.length) return
      const data: MealTemplateData = { name, meals: meals.map((m) => ({ foodId: m.foodId, name: m.name, kcal: m.kcal, protein: m.protein, time: m.time })) }
      const ex = templates.find((t) => t.data.name.toLowerCase() === name.toLowerCase())
      if (ex) store.update<MealTemplateData>(ex.id, () => data)
      else store.put<MealTemplateData>('mealtemplate', data)
    } else if (v.startsWith('del:')) {
      const t = store.get<MealTemplateData>(v.slice(4))
      if (t && confirm(`Obrisati šablon „${t.data.name}“?`)) store.remove(t.id)
    } else if (v) {
      const t = store.get<MealTemplateData>(v)
      if (t) loadMeals(t.data.meals)
    }
  }

  const missingKcal = settings.kcalGoal - planned.kcal
  const missingProt = settings.proteinGoal - planned.protein

  return (
    <div className="md:flex md:flex-col md:flex-1 md:min-h-0">
      <div className="md:flex-1 md:min-h-0 md:overflow-y-auto">
        <div className="flex flex-wrap items-center gap-1 mb-4">
          <IconButton title="Prethodni dan" onClick={() => go('ishrana', addDays(date, -1))}>
            <ChevronLeft size={18} />
          </IconButton>
          <div className="text-center min-w-[120px]">
            <div className="font-semibold">{relDay(date)}</div>
            <div className="text-xs text-ink-faint">{fmtLong(date)}</div>
          </div>
          <IconButton title="Sledeći dan" onClick={() => go('ishrana', addDays(date, 1))}>
            <ChevronRight size={18} />
          </IconButton>
          {date !== today() && (
            <Button variant="ghost" onClick={() => go('ishrana')}>
              Danas
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2">
            <Button onClick={() => loadMeals(yesterday)} disabled={!yesterday.length} title="Kopiraj jučerašnji plan (ništa pojedeno)">
              <Copy size={15} /> Juče
            </Button>
            <select className="text-sm py-1.5" value="" onChange={(e) => onTemplate(e.target.value)}>
              <option value="">Šablon ▾</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.data.name}
                </option>
              ))}
              <option value="__save" disabled={!meals.length}>
                + Sačuvaj kao šablon…
              </option>
              {templates.length > 0 && (
                <optgroup label="Obriši šablon">
                  {templates.map((t) => (
                    <option key={t.id} value={'del:' + t.id}>
                      ✕ {t.data.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <IconButton title="Istorija ishrane" onClick={() => setHistory(true)}>
              <History size={17} />
            </IconButton>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-3 mb-4">
          <GoalBar label="Kalorije" unit="" eaten={eaten.kcal} planned={planned.kcal} goal={settings.kcalGoal} />
          <GoalBar label="Proteini" unit=" g" eaten={eaten.protein} planned={planned.protein} goal={settings.proteinGoal} />
        </div>

        <SectionTitle>Obroci</SectionTitle>
        {meals.length === 0 ? (
          <Card className="mb-3">
            <Empty>Nema obroka. Dodaj, kopiraj „Juče“ ili učitaj šablon.</Empty>
          </Card>
        ) : (
          <div className="space-y-1.5 mb-3 max-w-3xl">
            {meals.map((m, i) => {
              const remind = mealRemindAt(exp[i], m, settings)
              const done = !!m.eatenAt
              const toggle = () => (done ? setMealEaten(date, m.id, null) : markMealEaten(date, m.id))
              return (
                <div
                  key={m.id}
                  draggable
                  onDragStart={() => setDrag(i)}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setOver(i)
                  }}
                  onDragEnd={() => {
                    setDrag(null)
                    setOver(null)
                  }}
                  onDrop={() => {
                    if (drag !== null && drag !== i) moveTo(drag, i)
                    setDrag(null)
                    setOver(null)
                  }}
                  onClick={toggle}
                  className={cx(
                    'group flex items-center gap-3 rounded-xl border-2 px-3 py-2 cursor-pointer select-none transition',
                    done ? 'meal-done' : 'meal-todo',
                    drag === i && 'opacity-40',
                    over === i && drag !== null && drag !== i && 'ring-2 ring-accent',
                  )}
                >
                  <GripVertical size={15} className="hidden md:block shrink-0 text-ink-faint opacity-0 group-hover:opacity-100 cursor-grab" />
                  <CheckCircle done={done} color={done ? '#16a34a' : '#e11d48'} onClick={toggle} size={28} />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">
                      {i + 1}. {m.name}
                    </div>
                    <div className="text-xs text-ink-faint">
                      <span className="sm:hidden tabular">
                        {m.kcal} kcal · {m.protein} g{done || m.time ? ' · ' : ''}
                      </span>
                      {done ? `pojedeno u ${timeOf(m.eatenAt!)}` : m.time ? `u ${m.time}${remind !== null ? ` · podsetnik ${fromMin(remind)}` : ''}` : ''}
                    </div>
                  </div>
                  <span className="hidden sm:inline text-sm tabular text-ink-soft whitespace-nowrap">
                    {m.kcal} kcal · {m.protein} g
                  </span>
                  <button
                    aria-label="Izmeni"
                    onClick={(e) => {
                      e.stopPropagation()
                      setEditing(m)
                    }}
                    className="w-7 h-7 grid place-items-center rounded-md text-ink-faint hover:text-ink hover:bg-black/5"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    aria-label="Obriši"
                    onClick={(e) => {
                      e.stopPropagation()
                      updateMeals((all) => all.filter((x) => x.id !== m.id))
                    }}
                    className="w-7 h-7 grid place-items-center rounded-md text-ink-faint hover:text-rose-600 hover:bg-black/5"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
        <Button variant="primary" onClick={() => setAdding(true)}>
          <Plus size={16} /> Dodaj obrok
        </Button>

        {(missingKcal > settings.kcalGoal * 0.05 || missingProt > settings.proteinGoal * 0.05) && (
          <Suggestions kcal={missingKcal} protein={missingProt} planned={meals} onAdd={(f) => addFood(date, f, meals, day.activity !== 'odmor')} />
        )}

        <KcalYear />
      </div>

      <HistoryModal open={history} onClose={() => setHistory(false)} />
      <AddMeal open={adding} planned={meals} onClose={() => setAdding(false)} onAdd={(f) => addFood(date, f, meals, day.activity !== 'odmor')} />
      <MealEditor
        meal={editing}
        onClose={() => setEditing(null)}
        onSave={(m) => updateMeals((all) => all.map((x) => (x.id === m.id ? m : x)))}
        onDelete={(id) => updateMeals((all) => all.filter((x) => x.id !== id))}
        defaultDelay={settings.remindDelay}
      />
    </div>
  )
}

function addFood(date: string, f: { id?: string; data: FoodData }, existing: Meal[], training: boolean) {
  const slot: MealSlot = null
  void training
  void existing
  const meal: Meal = { id: uid(), foodId: f.id, name: f.data.name, kcal: f.data.kcal, protein: f.data.protein, slot }
  const id = ensureMealDay(date)
  store.update<MealDayData>(id, (d) => ({ ...d, meals: [...d.meals, meal] }))
}

/** 1–3 obroka iz biblioteke koji zajedno najbolje popune ono što fali (omiljeni imaju prednost). */
function Suggestions({ kcal, protein, planned, onAdd }: { kcal: number; protein: number; planned: Meal[]; onAdd: (f: { id: string; data: FoodData }) => void }) {
  const foods = useKind<FoodData>('food')
  const [settings] = useSettings()
  const pick = useMemo(() => {
    const K = Math.max(kcal, 0)
    const P = Math.max(protein, 0)
    const gk = Math.max(settings.kcalGoal, 1)
    const gp = Math.max(settings.proteinGoal, 1)
    const inPlan = (f: { id: string; data: FoodData }) =>
      planned.some((m) => m.foodId === f.id || m.name.trim().toLowerCase() === f.data.name.trim().toLowerCase())
    const err = (list: { id: string; data: FoodData }[]) => {
      const k = list.reduce((s, f) => s + f.data.kcal, 0)
      const p = list.reduce((s, f) => s + f.data.protein, 0)
      const ek = (k < K ? (K - k) / gk : ((k - K) / gk) * 1.5) * 1
      const ep = p < P ? ((P - p) / gp) * 1.2 : ((p - P) / gp) * 0.2
      const fav = list.filter((f) => f.data.favorite).length * 0.04
      const rep = list.filter(inPlan).length * 0.15
      return ek + ep - fav + rep + list.length * 0.01
    }
    const cand = foods
      .filter((f) => f.data.kcal > 0 && f.data.kcal <= K + 400)
      .sort((a, b) => err([a]) - err([b]))
      .slice(0, 25)
    let best: { id: string; data: FoodData }[] = []
    let bestE = Infinity
    const n = cand.length
    for (let i = 0; i < n; i++) {
      const e1 = err([cand[i]])
      if (e1 < bestE) [best, bestE] = [[cand[i]], e1]
      for (let j = i + 1; j < n; j++) {
        const e2 = err([cand[i], cand[j]])
        if (e2 < bestE) [best, bestE] = [[cand[i], cand[j]], e2]
        for (let k = j + 1; k < n; k++) {
          const e3 = err([cand[i], cand[j], cand[k]])
          if (e3 < bestE) [best, bestE] = [[cand[i], cand[j], cand[k]], e3]
        }
      }
    }
    return best
  }, [foods, kcal, protein, planned, settings.kcalGoal, settings.proteinGoal])
  const sumK = pick.reduce((s, f) => s + f.data.kcal, 0)
  const sumP = pick.reduce((s, f) => s + f.data.protein, 0)
  return (
    <div className="mt-5 max-w-3xl">
      <SectionTitle>
        Fali još {[kcal > 0 && `${kcal} kcal`, protein > 0 && `${protein} g proteina`].filter(Boolean).join(' i ')} — predlog
      </SectionTitle>
      {pick.length === 0 ? (
        <div className="text-sm text-ink-faint">Dodaj obroke u biblioteku (tab Obroci) da bih mogao da predložim.</div>
      ) : (
        <div className="flex flex-wrap items-stretch gap-2">
          {pick.map((f) => (
            <button key={f.id} onClick={() => onAdd(f)} className="text-sm px-3 py-2 rounded-xl border border-line bg-paper-raised hover:bg-paper-sunk text-left">
              <div className="font-medium">
                + {f.data.name}
                {f.data.favorite && <Star size={11} className="inline ml-1 -mt-0.5 fill-amber-400 text-amber-400" />}
              </div>
              <div className="text-xs text-ink-faint tabular">
                {f.data.kcal} kcal · {f.data.protein} g
              </div>
            </button>
          ))}
          {pick.length > 1 && (
            <button
              onClick={() => pick.forEach((f) => onAdd(f))}
              className="text-sm px-3 py-2 rounded-xl border border-accent/50 text-accent hover:bg-accent/10 text-left"
            >
              <div className="font-medium">Dodaj sve</div>
              <div className="text-xs tabular opacity-80">
                {sumK} kcal · {sumP} g
              </div>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function AddMeal({ open, onClose, onAdd, planned }: { open: boolean; onClose: () => void; onAdd: (f: { id?: string; data: FoodData }) => void; planned: Meal[] }) {
  const foods = useKind<FoodData>('food')
  const [q, setQ] = useState('')
  const [custom, setCustom] = useState<FoodData>({ name: '', kcal: 0, protein: 0 })
  const [showNew, setShowNew] = useState(false)
  const [added, setAdded] = useState<string[]>([])
  const list = [...foods]
    .filter((f) => f.data.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(!!b.data.favorite) - Number(!!a.data.favorite) || a.data.name.localeCompare(b.data.name, 'sr', { numeric: true }))
  const close = () => {
    setAdded([])
    setQ('')
    setShowNew(false)
    onClose()
  }
  const add = (f: { id?: string; data: FoodData }) => {
    onAdd(f)
    setAdded((x) => [...x, f.data.name])
  }
  const addCustom = () => {
    if (!custom.name.trim()) return
    const data = { ...custom, name: custom.name.trim() }
    const id = store.put<FoodData>('food', data)
    add({ id, data })
    setCustom({ name: '', kcal: 0, protein: 0 })
    setShowNew(false)
  }
  const countIn = (f: { id: string; data: FoodData }) => planned.filter((m) => m.foodId === f.id).length

  return (
    <Modal
      open={open}
      onClose={close}
      wide
      title="Dodaj obroke za ovaj dan"
      footer={
        <>
          <span className="mr-auto text-sm text-ink-soft truncate">
            {added.length ? `Dodato redom: ${added.map((a, i) => `${i + 1}. ${a}`).join(' · ')}` : 'Klikni na obroke redom kojim ćeš ih jesti — prvi kliknut je prvi obrok.'}
          </span>
          <Button variant="primary" onClick={close}>
            Gotovo
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap gap-2 items-center mb-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input className="w-full pl-8" placeholder="Pretraži obroke…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button onClick={() => setShowNew(!showNew)}>
          <Plus size={15} /> Novi obrok
        </Button>
      </div>
      {showNew && (
        <div className="flex flex-wrap gap-2 items-center mb-3 p-2 rounded-lg bg-paper-sunk">
          <input className="flex-1 min-w-[160px]" placeholder="Naziv" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
          <input type="number" className="w-24" placeholder="kcal" value={custom.kcal || ''} onChange={(e) => setCustom({ ...custom, kcal: Number(e.target.value) })} />
          <input type="number" className="w-28" placeholder="proteini g" value={custom.protein || ''} onChange={(e) => setCustom({ ...custom, protein: Number(e.target.value) })} onKeyDown={(e) => e.key === 'Enter' && addCustom()} />
          <Button variant="primary" onClick={addCustom} disabled={!custom.name.trim()}>
            Sačuvaj i dodaj
          </Button>
        </div>
      )}
      {list.length === 0 ? (
        <Empty>{foods.length ? 'Nema obroka koji odgovaraju pretrazi.' : 'Lista je prazna — klikni „Novi obrok“.'}</Empty>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-2">
          {list.map((f) => {
            const n = countIn(f)
            const pos = planned.map((m, i) => (m.foodId === f.id ? i + 1 : 0)).filter(Boolean)
            return (
              <button
                key={f.id}
                onClick={() => add(f)}
                className={cx(
                  'relative text-left rounded-xl border-2 px-3 py-2 transition active:scale-[0.98]',
                  n > 0 ? 'border-emerald-500/60 bg-emerald-500/5' : 'border-line bg-paper-raised hover:border-accent hover:bg-accent-soft/40',
                )}
              >
                <div className="flex items-start gap-1.5">
                  <span className="flex-1 font-semibold leading-snug">{f.data.name}</span>
                  {f.data.favorite && <Star size={14} className="text-amber-500 fill-amber-500 shrink-0 mt-0.5" />}
                </div>
                <div className="text-sm text-ink-soft tabular mt-0.5">
                  {f.data.kcal} kcal · {f.data.protein} g
                </div>
                {n > 0 && <div className="text-xs text-emerald-600 mt-0.5">✓ u planu kao {pos.map((p) => `${p}.`).join(', ')}</div>}
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}

function MealEditor({
  meal,
  onClose,
  onSave,
  onDelete,
  defaultDelay,
}: {
  meal: Meal | null
  onClose: () => void
  onSave: (m: Meal) => void
  onDelete: (id: string) => void
  defaultDelay: number
}) {
  const [m, setM] = useState<Meal | null>(meal)
  const [last, setLast] = useState<Meal | null>(null)
  if (meal !== last) {
    setLast(meal)
    setM(meal)
  }
  if (!m) return null
  const set = <K extends keyof Meal>(k: K, v: Meal[K]) => setM((x) => (x ? { ...x, [k]: v } : x))
  return (
    <Modal
      open={!!meal}
      onClose={onClose}
      title="Izmeni obrok"
      footer={
        <>
          <Button
            variant="ghost"
            className="mr-auto text-rose-600"
            onClick={() => {
              onDelete(m.id)
              onClose()
            }}
          >
            <Trash2 size={15} /> Ukloni
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onSave(m)
              onClose()
            }}
          >
            Sačuvaj
          </Button>
        </>
      }
    >
      <Field label="Naziv">
        <input className="w-full" value={m.name} onChange={(e) => set('name', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="kcal">
          <input type="number" className="w-full" value={m.kcal} onChange={(e) => set('kcal', Number(e.target.value))} />
        </Field>
        <Field label="Proteini (g)">
          <input type="number" className="w-full" value={m.protein} onChange={(e) => set('protein', Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Planirano vreme (opciono)" hint="Prazno = aplikacija sama računa po prošlom obroku.">
        <input type="time" className="w-full" value={m.time ?? ''} onChange={(e) => set('time', e.target.value || undefined)} />
      </Field>
      <Field label="Podsetnik ako kasnim (minuta)">
        <input
          type="number"
          className="w-full"
          placeholder={String(defaultDelay)}
          value={m.remindAfter ?? ''}
          onChange={(e) => set('remindAfter', e.target.value === '' ? undefined : Number(e.target.value))}
        />
      </Field>
      {m.eatenAt && (
        <Field label="Pojedeno u">
          <input
            type="time"
            className="w-full"
            value={timeOf(m.eatenAt)}
            onChange={(e) => {
              if (!e.target.value) return
              const d = new Date(m.eatenAt!)
              const [h, mm] = e.target.value.split(':').map(Number)
              d.setHours(h, mm, 0, 0)
              set('eatenAt', d.toISOString())
            }}
          />
        </Field>
      )}
    </Modal>
  )
}

// ---------------- Lista obroka ----------------

function FoodLibrary() {
  const foods = useKind<FoodData>('food').sort((a, b) => Number(!!b.data.favorite) - Number(!!a.data.favorite) || a.data.name.localeCompare(b.data.name, 'sr', { numeric: true }))
  const [edit, setEdit] = useState<{ id?: string; data: FoodData } | null>(null)
  const [q, setQ] = useState('')
  const shown = foods.filter((f) => f.data.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div className="md:flex md:flex-col md:flex-1 md:min-h-0">
      <div className="flex flex-wrap gap-2 items-center mb-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input className="w-full pl-8" placeholder="Pretraži obroke…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="text-xs text-ink-faint">{foods.length} obroka</span>
        <Button variant="primary" className="ml-auto" onClick={() => setEdit({ data: { name: '', kcal: 0, protein: 0 } })}>
          <Plus size={16} /> Novi obrok
        </Button>
      </div>
      {foods.length === 0 ? (
        <Card>
          <Empty>Lista je prazna — dodaj prvi obrok.</Empty>
        </Card>
      ) : (
        <div className="md:flex-1 md:min-h-0 md:overflow-y-auto">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-1.5">
            {shown.map((f) => (
              <div
                key={f.id}
                onClick={() => setEdit({ id: f.id, data: f.data })}
                className="group flex items-center gap-2 rounded-lg border border-line bg-paper-raised px-2.5 py-1.5 cursor-pointer hover:border-ink-faint"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{f.data.name}</div>
                  <div className="text-xs text-ink-faint tabular">
                    {f.data.kcal} kcal · {f.data.protein} g
                  </div>
                </div>
                <button
                  aria-label="Omiljeno"
                  onClick={(e) => {
                    e.stopPropagation()
                    store.update<FoodData>(f.id, (d) => ({ ...d, favorite: !d.favorite }))
                  }}
                  className={cx('shrink-0', f.data.favorite ? 'text-amber-500' : 'text-ink-faint opacity-0 group-hover:opacity-100')}
                >
                  <Star size={15} className={f.data.favorite ? 'fill-amber-500' : ''} />
                </button>
              </div>
            ))}
          </div>
          {shown.length === 0 && <Empty>Nema obroka koji odgovaraju pretrazi.</Empty>}
        </div>
      )}
      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Izmeni obrok' : 'Novi obrok'}
        footer={
          <>
            {edit?.id && (
              <Button
                variant="ghost"
                className="mr-auto text-rose-600"
                onClick={() => {
                  store.remove(edit.id!)
                  setEdit(null)
                }}
              >
                Obriši
              </Button>
            )}
            <Button
              variant="primary"
              disabled={!edit?.data.name.trim()}
              onClick={() => {
                if (!edit) return
                if (edit.id) store.update<FoodData>(edit.id, () => edit.data)
                else store.put<FoodData>('food', edit.data)
                setEdit(null)
              }}
            >
              Sačuvaj
            </Button>
          </>
        }
      >
        {edit && (
          <>
            <Field label="Naziv">
              <input className="w-full" value={edit.data.name} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, name: e.target.value } })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="kcal">
                <input type="number" className="w-full" value={edit.data.kcal || ''} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, kcal: Number(e.target.value) } })} />
              </Field>
              <Field label="Proteini (g)">
                <input type="number" className="w-full" value={edit.data.protein || ''} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, protein: Number(e.target.value) } })} />
              </Field>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}

// ---------------- Kilaža ----------------

export function Weight() {
  const weights = useKind<WeightData>('weight').sort((a, b) => a.data.date.localeCompare(b.data.date))
  const goals = useKind<GoalData>('goal')
  const [settings] = useSettings()
  const [kg, setKg] = useState('')
  const [date, setDate] = useState(today())
  const save = () => {
    const v = Number(kg.replace(',', '.'))
    if (!v) return
    const ex = weights.find((w) => w.data.date === date)
    if (ex) store.update<WeightData>(ex.id, () => ({ date, kg: v }))
    else store.put<WeightData>('weight', { date, kg: v })
    setKg('')
  }
  const kgGoal = goals.find((g) => g.data.type === 'kg')
  const startDate = settings.bulkStart || '2026-11-01'
  const start = bulkStartWeight()
  const last = weights[weights.length - 1]
  const target = kgGoal?.data.target ?? null
  const left = target !== null && last ? +(target - last.data.kg).toFixed(1) : null

  return (
    <div className="lg:grid lg:grid-cols-[1fr_280px] gap-4 md:flex-1 md:min-h-0">
      <Card className="p-3 mb-4 lg:mb-0 flex flex-col min-h-[360px]">
        <div className="flex flex-wrap justify-center gap-x-8 gap-y-1 text-base mb-2">
          <span>
            <span className="text-ink-faint">Početak </span>
            <b className="text-[#2563eb]">{start ? `${start.kg} kg` : '—'}</b>
            <span className="text-ink-faint"> ({fmtShort(startDate)})</span>
          </span>
          <span>
            <span className="text-ink-faint">Sada </span>
            <b>{last ? `${last.data.kg} kg` : '—'}</b>
            {start && last && last.data.date >= startDate && (
              <b className={last.data.kg >= start.kg ? 'text-emerald-600' : 'text-rose-600'}>
                {' '}
                ({last.data.kg >= start.kg ? '+' : ''}
                {(last.data.kg - start.kg).toFixed(1)})
              </b>
            )}
          </span>
          <span>
            <span className="text-ink-faint">Cilj </span>
            <b className="text-emerald-600">{target !== null ? `${target} kg` : '—'}</b>
            {kgGoal?.data.deadline && <span className="text-ink-faint"> do {fmtShort(kgGoal.data.deadline)}</span>}
          </span>
          {left !== null && (
            <span>
              <span className="text-ink-faint">Još </span>
              <b>{left > 0 ? `${left} kg` : 'cilj dostignut 🎉'}</b>
            </span>
          )}
        </div>
        <div className="flex-1 min-h-0">
          <WeightChart
            weights={weights.map((w) => w.data)}
            startDate={startDate}
            startKg={start?.kg ?? null}
            targetKg={target}
            targetDate={kgGoal?.data.deadline ?? null}
          />
        </div>
      </Card>
      <div className="flex flex-col gap-3 min-h-0">
        <Card className="p-3">
          <div className="text-xs font-semibold mb-1.5">Nova kilaža</div>
          <div className="flex flex-col gap-2">
            <input inputMode="decimal" className="w-full" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
            <input type="date" className="w-full" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <Button variant="primary" className="w-full mt-2" onClick={save}>
            Upiši kg
          </Button>
        </Card>
        <Card className="px-3 py-1 min-h-0 flex-1 overflow-y-auto">
          <ul className="divide-y divide-line">
            {[...weights].reverse().map((w) => (
              <li key={w.id} className="flex items-center py-1 text-sm">
                <span className="flex-1 text-ink-soft">{fmtShort(w.data.date)}</span>
                <span className="tabular font-medium mr-2">{w.data.kg} kg</span>
                <IconButton title="Obriši" onClick={() => store.remove(w.id)} className="w-7 h-7">
                  <Trash2 size={13} />
                </IconButton>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}

/** Boja trake: crvena na početku, žuta na pola, zelena kad je cilj ispunjen. */
export function goalColor(ratio: number): string {
  const r = Math.max(0, ratio)
  if (r >= 1) return 'hsl(135 65% 40%)' // cilj ispunjen — zelena
  const hue = Math.round(48 * Math.pow(r, 1.4)) // crvena → narandžasta → žuta
  return `hsl(${hue} 80% 50%)`
}

// ---------------- Traka dana (cilj ispunjen ili ne) ----------------

function HistoryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const days = useKind<MealDayData>('mealday')
    .filter((m) => m.data.meals.length > 0)
    .sort((a, b) => b.data.date.localeCompare(a.data.date))
  const [settings] = useSettings()
  return (
    <Modal open={open} onClose={onClose} wide title="Istorija ishrane">
      {days.length === 0 ? (
        <Empty>Još nema upisanih dana.</Empty>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {days.map((md) => {
            const t = totals(md.data.meals)
            const ok = t.kcal >= settings.kcalGoal && t.protein >= settings.proteinGoal
            return (
              <div key={md.id} className={cx('rounded-xl border-2 p-3', ok ? 'meal-done' : md.data.date === today() ? 'border-line' : 'meal-todo')}>
                <div className="flex items-baseline justify-between gap-2">
                  <button
                    className="font-semibold hover:underline text-left"
                    onClick={() => {
                      onClose()
                      go('ishrana', md.data.date)
                    }}
                  >
                    {fmtLong(md.data.date)}
                  </button>
                  <span className="text-xs">{ok ? '✓ cilj' : ''}</span>
                </div>
                <div className="text-sm tabular mt-0.5">
                  <b>{t.kcal}</b> kcal · <b>{t.protein}</b> g
                  <span className="text-ink-faint"> / {settings.kcalGoal} · {settings.proteinGoal} g</span>
                </div>
                <ul className="mt-2 space-y-0.5 text-sm">
                  {md.data.meals.map((m, i) => (
                    <li key={m.id} className={cx('flex justify-between gap-2', !m.eatenAt && 'line-through opacity-50')}>
                      <span className="truncate">
                        {i + 1}. {m.name}
                      </span>
                      <span className="tabular text-ink-soft shrink-0">
                        {m.eatenAt ? timeOf(m.eatenAt) + ' · ' : ''}
                        {m.kcal} kcal
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
