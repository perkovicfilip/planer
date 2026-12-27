import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { store, useKind } from '../lib/store'
import { fmtShort, today } from '../lib/dates'
import { fmt, goalProgress } from '../lib/goals'
import type { GoalData, SavingData } from '../lib/types'
import { Button, Field, Modal } from './kit'

/** Dodaj u ušteđevinu + istorija uplata za cilj. */
export function Savings({ goalId, onClose }: { goalId: string | null; onClose: () => void }) {
  const all = useKind<SavingData>('saving')
  const goal = goalId ? store.get<GoalData>(goalId) : undefined
  const list = all.filter((s) => s.data.goalId === goalId).sort((a, b) => b.data.date.localeCompare(a.data.date))
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const unit = goal?.data.unit ?? ''
  const add = () => {
    const v = Number(amount.replace(',', '.'))
    if (!goalId || !v) return
    store.put<SavingData>('saving', { goalId, date, amount: v })
    store.update<GoalData>(goalId, (d) => ({ ...d, current: (goalProgress(d).current ?? 0) + v, manual: true }))
    setAmount('')
  }
  const remove = (id: string, v: number) => {
    if (!goalId || !confirm(`Obrisati uplatu ${fmt(v)} ${unit}?`)) return
    store.remove(id)
    store.update<GoalData>(goalId, (d) => ({ ...d, current: (d.current ?? 0) - v }))
  }
  const total = list.reduce((s, x) => s + x.data.amount, 0)
  return (
    <Modal open={!!goalId} onClose={onClose} title={goal ? `Ušteđevina · ${goal.data.title}` : 'Ušteđevina'}>
      <div className="grid grid-cols-[1fr_auto_auto] gap-2 items-end mb-4">
        <Field label={`Dodao danas (${unit || 'iznos'})`}>
          <input
            autoFocus
            inputMode="decimal"
            className="w-full text-lg"
            placeholder="npr. 200"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
        </Field>
        <Field label="Datum">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value || today())} />
        </Field>
        <div className="pb-3">
          <Button variant="primary" onClick={add} disabled={!Number(amount.replace(',', '.'))}>
            Dodaj
          </Button>
        </div>
      </div>
      <div className="flex justify-between text-sm mb-1">
        <span className="font-semibold">Istorija</span>
        {list.length > 0 && (
          <span className="text-ink-faint tabular">
            ukupno uplaćeno {fmt(total)} {unit}
          </span>
        )}
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-ink-faint">Još nema uplata.</p>
      ) : (
        <ul className="divide-y divide-line max-h-[45vh] overflow-y-auto">
          {list.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-1.5 text-sm">
              <span className="flex-1 text-ink-soft">{fmtShort(s.data.date)}</span>
              <span className="tabular font-semibold">
                {s.data.amount > 0 ? '+' : ''}
                {fmt(s.data.amount)} {unit}
              </span>
              <button title="Obriši" className="text-ink-faint hover:text-rose-600" onClick={() => remove(s.id, s.data.amount)}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
