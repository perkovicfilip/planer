import { useState } from 'react'
import { Plus } from 'lucide-react'
import { store, useKind } from '../lib/store'
import { addDays, fmtShort, today } from '../lib/dates'
import type { Category, EventData } from '../lib/types'
import { Card } from './kit'

export const LICNO_COLOR = '#9ca3af'

/** „Lična karta 21.12. 10:00“ → naziv, datum, vreme. */
export function parseQuick(text: string): { title: string; date: string; start?: string } {
  let s = ` ${text.trim()} `
  const t = today()
  let date = t
  let start: string | undefined
  const tm = s.match(/\s(?:u\s+)?(\d{1,2})[:h](\d{2})\s/i)
  if (tm) {
    start = `${tm[1].padStart(2, '0')}:${tm[2]}`
    s = s.replace(tm[0], ' ')
  }
  const dm = s.match(/\s(\d{1,2})\.(\d{1,2})\.(\d{4})?\.?\s/)
  if (dm) {
    const d = dm[1].padStart(2, '0')
    const m = dm[2].padStart(2, '0')
    let y = dm[3] ? Number(dm[3]) : Number(t.slice(0, 4))
    if (!dm[3] && `${y}-${m}-${d}` < t) y += 1
    date = `${y}-${m}-${d}`
    s = s.replace(dm[0], ' ')
  } else if (/\sprekosutra\s/i.test(s)) {
    date = addDays(t, 2)
    s = s.replace(/\sprekosutra\s/i, ' ')
  } else if (/\ssutra\s/i.test(s)) {
    date = addDays(t, 1)
    s = s.replace(/\ssutra\s/i, ' ')
  } else if (/\sdanas\s/i.test(s)) {
    s = s.replace(/\sdanas\s/i, ' ')
  }
  return { title: s.replace(/\s+/g, ' ').trim(), date, start }
}

/** Brzo dodavanje lične obaveze jednim redom. */
export function QuickAdd() {
  const cats = useKind<Category>('category')
  const [text, setText] = useState('')
  const p = parseQuick(text)
  const add = () => {
    if (!p.title) return
    let cat = cats.find((c) => c.data.name.trim().toLowerCase() === 'lično' || c.data.name.trim().toLowerCase() === 'licno')
    const catId = cat?.id ?? store.put<Category>('category', { name: 'Lično', color: LICNO_COLOR, group: 'licno', order: 0 })
    store.put<EventData>('event', { title: p.title, categoryId: catId, date: p.date, start: p.start, repeat: 'none', remindBefore: [] })
    setText('')
  }
  return (
    <Card className="p-3 mb-3">
      <div className="text-sm font-semibold mb-2 flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: LICNO_COLOR }} />
        Brzo dodaj — Lično
      </div>
      <div className="flex gap-1">
        <input
          className="flex-1 min-w-0 text-sm py-1"
          placeholder="Lična karta 21.12. 10:00"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button className="px-2 rounded-lg border border-line text-ink-soft hover:text-ink disabled:opacity-40" onClick={add} disabled={!p.title} title="Dodaj">
          <Plus size={15} />
        </button>
      </div>
      {text.trim() && (
        <div className="text-xs text-ink-faint mt-1.5 truncate">
          → <b className="text-ink-soft">{p.title || '…'}</b> · {fmtShort(p.date)}
          {p.start ? ` u ${p.start}` : ''}
        </div>
      )}
    </Card>
  )
}
