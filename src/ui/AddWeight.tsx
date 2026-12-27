import { useState } from 'react'
import { store } from '../lib/store'
import { today } from '../lib/dates'
import type { WeightData } from '../lib/types'
import { Button, Field, Modal } from './kit'

/** Brz unos najnovije kilaže. */
export function AddWeight({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [kg, setKg] = useState('')
  const [date, setDate] = useState(today())
  const save = () => {
    const v = Number(kg.replace(',', '.'))
    if (!v) return
    const ex = store.list<WeightData>('weight').find((w) => w.data.date === date)
    if (ex) store.update<WeightData>(ex.id, () => ({ date, kg: v }))
    else store.put<WeightData>('weight', { date, kg: v })
    setKg('')
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nova kilaža"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Otkaži
          </Button>
          <Button variant="primary" onClick={save} disabled={!Number(kg.replace(',', '.'))}>
            Sačuvaj
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kilaža (kg)">
          <input
            autoFocus
            inputMode="decimal"
            className="w-full text-lg"
            placeholder="npr. 72.4"
            value={kg}
            onChange={(e) => setKg(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
        </Field>
        <Field label="Datum">
          <input type="date" className="w-full" value={date} onChange={(e) => setDate(e.target.value || today())} />
        </Field>
      </div>
    </Modal>
  )
}
