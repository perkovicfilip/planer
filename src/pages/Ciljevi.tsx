import { useState } from 'react'
import { Plus, Pencil } from 'lucide-react'
import { store, useKind, useVersion } from '../lib/store'
import type { GoalData, GoalType } from '../lib/types'
import { goalLabel, goalProgress, progressColor, fmt, espbInApp, latestWeight, espbStats } from '../lib/goals'
import { balance, hasTransactions } from '../lib/finance'
import { getSettings } from '../lib/logic'
import { DEFAULT_SETTINGS, type SettingsData, type WeightData } from '../lib/types'
import { addDays, fmtShort, today, daysBetween } from '../lib/dates'
import { GoalCounter } from '../ui/GoalCounter'
import { Button, Card, Empty, Field, IconButton, Modal, PageHeader, Progress } from '../ui/kit'

const TYPES: { v: GoalType; label: string; hint: string }[] = [
  { v: 'kg', label: 'Kilaža', hint: 'Prati se automatski iz merenja kilaže.' },
  { v: 'espb', label: 'ESPB', hint: 'Računa se iz položenih predmeta.' },
  { v: 'predmeti', label: 'Broj položenih predmeta', hint: 'Broji predmete koje označiš kao položene.' },
  { v: 'novac', label: 'Novac', hint: 'Računa se iz Finansija: početno stanje + prihodi − troškovi.' },
  { v: 'custom', label: 'Nešto drugo', hint: 'Ručno upisuješ napredak.' },
]

export default function Ciljevi({ embedded = false }: { embedded?: boolean }) {
  useVersion()
  const goals = useKind<GoalData>('goal').sort((a, b) => a.data.order - b.data.order)
  const [edit, setEdit] = useState<string | 'new' | null>(null)
  return (
    <div>
      {embedded ? (
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Ciljevi</div>
          <Button variant="primary" onClick={() => setEdit('new')}>
            <Plus size={16} /> Cilj
          </Button>
        </div>
      ) : (
        <PageHeader
          title="Ciljevi"
          sub="Za narednih godinu dana"
          right={
            <Button variant="primary" onClick={() => setEdit('new')}>
              <Plus size={16} /> Cilj
            </Button>
          }
        />
      )}
      {goals.length === 0 && <Empty>Još nema ciljeva. Dodaj prvi — npr. „85 kg do septembra“.</Empty>}
      <div className="grid md:grid-cols-2 gap-3">
        {goals.map((g) => {
          const p = goalProgress(g.data)
          const manual = g.data.type === 'custom' || (g.data.type === 'novac' && !hasTransactions() && !getSettings().balanceStart)
          return (
            <Card key={g.id} className="p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium">{g.data.title}</div>
                  <div className="text-xs text-ink-faint">
                    {TYPES.find((t) => t.v === g.data.type)?.label}
                    {(() => {
                      const dl = goalLabel(g.data).deadline
                      return dl ? ` · do ${fmtShort(dl)} (${Math.max(0, daysBetween(today(), dl))} dana)` : ''
                    })()}
                  </div>
                </div>
                <IconButton title="Izmeni" onClick={() => setEdit(g.id)}>
                  <Pencil size={15} />
                </IconButton>
              </div>
              <div className="text-lg font-semibold tabular mt-3">{p.text}</div>
              <div className="mt-2">
                <Progress value={p.pct} max={100} color={progressColor(p.pct)} height={10} />
              </div>
              <div className="text-xs text-ink-faint mt-1.5">{Math.round(p.pct)}% puta</div>
              <GoalCounter id={g.id} data={g.data} />
              {manual && (
                <div className="flex gap-2 mt-3">
                  <input
                    type="number"
                    className="flex-1"
                    placeholder="Trenutno stanje"
                    defaultValue={g.data.current ?? ''}
                    onBlur={(e) => {
                      const v = Number(e.target.value)
                      if (!Number.isNaN(v)) store.update<GoalData>(g.id, (d) => ({ ...d, current: v }))
                    }}
                  />
                </div>
              )}
              {g.data.type === 'kg' && (
                <a href="#/ishrana/kilaza" className="text-xs text-accent mt-3 inline-block">
                  Upiši novu kilažu →
                </a>
              )}
            </Card>
          )
        })}
      </div>
      <GoalEditor id={edit} onClose={() => setEdit(null)} count={goals.length} />
    </div>
  )
}

function GoalEditor({ id, onClose, count }: { id: string | 'new' | null; onClose: () => void; count: number }) {
  const existing = id && id !== 'new' ? store.get<GoalData>(id) : undefined
  const blank = (): GoalData => ({
    title: '',
    type: 'kg',
    target: 0,
    deadline: addDays(today(), 365),
    order: count + 1,
    color: '#2563eb',
  })
  const [d, setD] = useState<GoalData>(blank())
  const [now, setNow] = useState<string>('')
  const [lastId, setLastId] = useState<string | null>(null)
  const currentOf = (g: GoalData): number | null => {
    if (g.type === 'espb') return espbStats().espb
    if (g.type === 'kg') return latestWeight()?.kg ?? null
    if (g.type === 'novac' && (hasTransactions() || getSettings().balanceStart)) return balance()
    if (g.type === 'predmeti') return espbStats().passedInApp
    return g.current ?? null
  }
  if (id !== lastId) {
    setLastId(id)
    const g = existing?.data ?? blank()
    setD(g)
    const c = id ? currentOf(g) : null
    setNow(c === null ? '' : String(c))
  }
  const set = <K extends keyof GoalData>(k: K, v: GoalData[K]) => setD((x) => ({ ...x, [k]: v }))
  const save = () => {
    if (!d.title.trim()) return
    let data = { ...d }
    const v = now.trim() === '' ? null : Number(now.replace(',', '.'))
    const before = currentOf(d)
    if (v !== null && !Number.isNaN(v) && v !== before) {
      // upiši trenutno stanje tamo odakle se cilj računa
      if (d.type === 'espb') setSetting({ baseEspb: v - espbInApp() })
      else if (d.type === 'kg') {
        const ex = store.list<WeightData>('weight').find((w) => w.data.date === today())
        if (ex) store.update<WeightData>(ex.id, () => ({ date: today(), kg: v }))
        else store.put<WeightData>('weight', { date: today(), kg: v })
      } else if (d.type === 'novac' && (hasTransactions() || getSettings().balanceStart)) {
        setSetting({ balanceStart: getSettings().balanceStart + (v - balance()) })
      } else if (d.type !== 'predmeti') data = { ...data, current: v }
    }
    if (existing) store.update<GoalData>(existing.id, () => data)
    else store.put<GoalData>('goal', data)
    onClose()
  }
  return (
    <Modal
      open={!!id}
      onClose={onClose}
      title={existing ? 'Izmeni cilj' : 'Novi cilj'}
      footer={
        <>
          {existing && (
            <Button
              variant="ghost"
              className="mr-auto text-rose-600"
              onClick={() => {
                if (confirm('Obrisati cilj?')) {
                  store.remove(existing.id)
                  onClose()
                }
              }}
            >
              Obriši
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Otkaži
          </Button>
          <Button variant="primary" onClick={save} disabled={!d.title.trim()}>
            Sačuvaj
          </Button>
        </>
      }
    >
      <Field label="Naziv">
        <input className="w-full" placeholder="npr. Da se ugojim na 85 kg" value={d.title} onChange={(e) => set('title', e.target.value)} />
      </Field>
      <Field label="Vrsta" hint={TYPES.find((t) => t.v === d.type)?.hint}>
        <select className="w-full" value={d.type} onChange={(e) => set('type', e.target.value as GoalType)}>
          {TYPES.map((t) => (
            <option key={t.v} value={t.v}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cilj">
          <input type="number" className="w-full" value={d.target || ''} onChange={(e) => set('target', Number(e.target.value))} />
        </Field>
        <Field
          label="Trenutno"
          hint={
            d.type === 'espb'
              ? 'Koliko ESPB imaš sada.'
              : d.type === 'kg'
                ? 'Upisaće se kao današnja kilaža.'
                : d.type === 'predmeti'
                  ? 'Broji se sam iz Predmeta.'
                  : undefined
          }
        >
          <input type="number" className="w-full" disabled={d.type === 'predmeti'} value={now} onChange={(e) => setNow(e.target.value)} />
        </Field>
      </div>
      {(d.type === 'novac' || d.type === 'custom') && (
        <Field label="Jedinica">
          <input className="w-full" placeholder={d.type === 'novac' ? 'din' : 'npr. knjiga'} value={d.unit ?? ''} onChange={(e) => set('unit', e.target.value)} />
        </Field>
      )}
      <Field label="Rok">
        <input type="date" className="w-full" value={d.deadline ?? ''} onChange={(e) => set('deadline', e.target.value || undefined)} />
      </Field>
      <Field label="Međuciljevi (opciono)">
        <div className="space-y-1.5">
          {(d.milestones ?? []).map((m, i) => (
            <div key={i} className="flex gap-2 items-center">
              <input
                type="date"
                className="flex-1"
                value={m.date}
                onChange={(e) => set('milestones', (d.milestones ?? []).map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))}
              />
              <input
                type="number"
                className="w-24"
                value={m.value}
                onChange={(e) => set('milestones', (d.milestones ?? []).map((x, j) => (j === i ? { ...x, value: Number(e.target.value) } : x)))}
              />
              <button type="button" className="text-ink-faint hover:text-ink px-1" title="Ukloni" onClick={() => set('milestones', (d.milestones ?? []).filter((_, j) => j !== i))}>
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="text-sm text-accent"
            onClick={() => set('milestones', [...(d.milestones ?? []), { date: d.deadline ?? today(), value: d.target }])}
          >
            + Međucilj
          </button>
        </div>
      </Field>
      <Field label="Brojač dana (opciono)">
        <label className="flex items-center gap-2 text-sm mb-1.5">
          <input
            type="checkbox"
            checked={!!d.counter}
            onChange={(e) => set('counter', e.target.checked ? { label: 'Fokus', start: today(), best: 0 } : undefined)}
          />
          Broji dane u nizu (sa Reset dugmetom i rekordom)
        </label>
        {d.counter && (
          <div className="grid grid-cols-2 gap-2">
            <input className="w-full" placeholder="Naziv (npr. Fokus)" value={d.counter.label} onChange={(e) => set('counter', { ...d.counter!, label: e.target.value })} />
            <input type="date" className="w-full" value={d.counter.start} onChange={(e) => set('counter', { ...d.counter!, start: e.target.value || today() })} title="Od kada se broji" />
          </div>
        )}
      </Field>
      {d.target > 0 && <div className="text-xs text-ink-faint">Cilj: {fmt(d.target)}</div>}
    </Modal>
  )
}

function setSetting(patch: Partial<SettingsData>) {
  const it = store.list<SettingsData>('settings').sort((a, b) => a.id.localeCompare(b.id))[0]
  if (it) store.update<SettingsData>(it.id, (x) => ({ ...DEFAULT_SETTINGS, ...x, ...patch }))
  else store.put<SettingsData>('settings', { ...DEFAULT_SETTINGS, ...patch }, 'settings-singleton')
}
