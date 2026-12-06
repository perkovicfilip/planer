import { useState } from 'react'
import { Send, Trash2 } from 'lucide-react'
import { store, useKind } from '../lib/store'
import type { NoteData } from '../lib/types'
import { fmtShort, iso } from '../lib/dates'
import { Button, Card, CheckCircle, Empty, IconButton, PageHeader, SectionTitle, cx } from '../ui/kit'

const isImportant = (n: NoteData) => n.important ?? (n.priority === 1 || n.priority === 2)
const isUrgent = (n: NoteData) => n.urgent ?? (n.priority === 1 || n.priority === 3)
// rang: bitno+hitno, bitno, hitno, ništa
const rank = (n: NoteData) => {
  const b = isImportant(n)
  const h = isUrgent(n)
  return b && h ? 0 : b ? 1 : h ? 2 : 3
}

export default function Beleske() {
  const notes = useKind<NoteData>('note')
  const [text, setText] = useState('')
  const sorted = [...notes].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const open = sorted.filter((n) => !n.data.done).sort((a, b) => rank(a.data) - rank(b.data))
  const done = sorted.filter((n) => n.data.done)
  const add = () => {
    if (!text.trim()) return
    store.put<NoteData>('note', { text: text.trim(), done: false })
    setText('')
  }
  return (
    <div>
      <PageHeader title="Beleške" sub="Brzo ubaci misao — sredi kad stigneš." />
      <div className="flex gap-2 mb-5">
        <textarea
          rows={2}
          className="flex-1"
          placeholder="npr. Pitati asistenta za bodove sa kolokvijuma…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              add()
            }
          }}
        />
        <Button variant="primary" onClick={add} disabled={!text.trim()} title="Sačuvaj">
          <Send size={16} />
        </Button>
      </div>
      <Card className="px-4 py-1 mb-5">
        {open.length === 0 ? (
          <Empty>Sve je sređeno.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {open.map((n) => (
              <NoteRow key={n.id} id={n.id} data={n.data} at={n.updated_at} />
            ))}
          </ul>
        )}
      </Card>
      {done.length > 0 && (
        <>
          <SectionTitle>Završeno</SectionTitle>
          <Card className="px-4 py-1">
            <ul className="divide-y divide-line">
              {done.slice(0, 30).map((n) => (
                <NoteRow key={n.id} id={n.id} data={n.data} at={n.updated_at} />
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  )
}

function Toggle({ on, label, color, onClick }: { on: boolean; label: string; color: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cx('w-16 py-1 rounded-lg text-xs font-semibold border transition', on ? 'text-white border-transparent' : 'text-ink-faint border-line hover:text-ink')}
      style={on ? { background: color } : undefined}
    >
      {label}
    </button>
  )
}

function NoteRow({ id, data, at }: { id: string; data: NoteData; at: string }) {
  const b = isImportant(data)
  const h = isUrgent(data)
  return (
    <li className="flex items-start gap-3 py-3">
      <CheckCircle done={data.done} color="#64748b" size={22} onClick={() => store.update<NoteData>(id, (d) => ({ ...d, done: !d.done }))} />
      <div className={cx('flex-1 min-w-0', data.done && 'opacity-50 line-through')}>
        <div className="text-sm whitespace-pre-wrap break-words">{data.text}</div>
        <div className="text-xs text-ink-faint mt-0.5">{fmtShort(iso(new Date(at)))}</div>
      </div>
      {!data.done && (
        <div className="flex gap-1.5 shrink-0 self-center">
          <Toggle on={b} label="Bitno" color="#2563eb" onClick={() => store.update<NoteData>(id, (d) => ({ ...d, important: !b, urgent: h, priority: undefined }))} />
          <Toggle on={h} label="Hitno" color="#e11d48" onClick={() => store.update<NoteData>(id, (d) => ({ ...d, urgent: !h, important: b, priority: undefined }))} />
        </div>
      )}
      <IconButton title="Obriši" onClick={() => store.remove(id)}>
        <Trash2 size={14} />
      </IconButton>
    </li>
  )
}
