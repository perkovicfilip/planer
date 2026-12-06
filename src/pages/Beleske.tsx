import { useState } from 'react'
import { Send, Trash2 } from 'lucide-react'
import { store, useKind } from '../lib/store'
import type { NoteData } from '../lib/types'
import { fmtShort, iso } from '../lib/dates'
import { Button, Card, CheckCircle, Empty, IconButton, PageHeader, SectionTitle, cx } from '../ui/kit'

type Prio = 1 | 2 | 3 | 4
// Ajzenhauerova matrica: redosled je i rang na listi
const PRIO: { v: Prio; label: string; hint: string; color: string }[] = [
  { v: 1, label: 'Hitno i bitno', hint: 'uradi odmah', color: '#e11d48' },
  { v: 2, label: 'Bitno, nije hitno', hint: 'isplaniraj kad ćeš', color: '#2563eb' },
  { v: 3, label: 'Hitno, nije bitno', hint: 'reši brzo ili prepusti', color: '#f59e0b' },
  { v: 4, label: 'Ni hitno ni bitno', hint: 'kad stigneš ili obriši', color: '#94a3b8' },
]
const prioOf = (n: NoteData): Prio => n.priority ?? 2

export default function Beleske() {
  const notes = useKind<NoteData>('note')
  const [text, setText] = useState('')
  const [prio, setPrio] = useState<Prio>(2)
  const sorted = [...notes].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const open = sorted.filter((n) => !n.data.done)
  const done = sorted.filter((n) => n.data.done)
  const add = () => {
    if (!text.trim()) return
    store.put<NoteData>('note', { text: text.trim(), done: false, priority: prio })
    setText('')
  }
  return (
    <div>
      <PageHeader title="Beleške" />
      <div className="flex gap-2 mb-2">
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
      <div className="flex flex-wrap gap-1.5 mb-5">
        {PRIO.map((p) => (
          <button
            key={p.v}
            onClick={() => setPrio(p.v)}
            className={cx(
              'px-3 py-1 rounded-full text-sm border inline-flex items-center gap-1.5',
              prio === p.v ? 'font-semibold border-ink' : 'border-line text-ink-soft',
            )}
          >
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />
            {p.label}
          </button>
        ))}
      </div>

      {open.length === 0 ? (
        <Card className="px-4 py-1 mb-5">
          <Empty>Sve je sređeno.</Empty>
        </Card>
      ) : (
        PRIO.map((p) => {
          const list = open.filter((n) => prioOf(n.data) === p.v)
          if (!list.length) return null
          return (
            <div key={p.v} className="mb-4">
              <div className="flex items-baseline gap-2 mb-1.5">
                <span className="w-3 h-3 rounded-full self-center" style={{ background: p.color }} />
                <span className="font-semibold">{p.label}</span>
                <span className="text-xs text-ink-faint">{p.hint} · {list.length}</span>
              </div>
              <div className="rounded-xl border border-line bg-paper-raised px-4 py-1" style={{ borderLeft: `4px solid ${p.color}` }}>
                <ul className="divide-y divide-line">
                  {list.map((n) => (
                    <NoteRow key={n.id} id={n.id} data={n.data} at={n.updated_at} />
                  ))}
                </ul>
              </div>
            </div>
          )
        })
      )}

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

function NoteRow({ id, data, at }: { id: string; data: NoteData; at: string }) {
  const cur = prioOf(data)
  return (
    <li className="flex items-start gap-3 py-3">
      <CheckCircle done={data.done} color="#64748b" size={22} onClick={() => store.update<NoteData>(id, (d) => ({ ...d, done: !d.done }))} />
      <div className={cx('flex-1 min-w-0', data.done && 'opacity-50 line-through')}>
        <div className="text-sm whitespace-pre-wrap break-words">{data.text}</div>
        <div className="text-xs text-ink-faint mt-0.5">{fmtShort(iso(new Date(at)))}</div>
      </div>
      {!data.done && (
        <div className="flex gap-1 shrink-0 self-center" title="Promeni prioritet">
          {PRIO.map((p) => (
            <button
              key={p.v}
              title={p.label}
              onClick={() => store.update<NoteData>(id, (d) => ({ ...d, priority: p.v }))}
              className={cx('w-5 h-5 rounded-full border-2 transition', cur === p.v ? 'scale-110' : 'opacity-30 hover:opacity-80')}
              style={{ background: p.color, borderColor: cur === p.v ? 'rgb(var(--ink))' : 'transparent' }}
            />
          ))}
        </div>
      )}
      <IconButton title="Obriši" onClick={() => store.remove(id)}>
        <Trash2 size={14} />
      </IconButton>
    </li>
  )
}
