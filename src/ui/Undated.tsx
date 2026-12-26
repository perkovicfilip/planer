import { useState } from 'react'
import { CalendarPlus, Plus, X } from 'lucide-react'
import { store, useKind } from '../lib/store'
import type { Category, EventData, FloatingData } from '../lib/types'
import { Button, Card, cx } from './kit'

/** Događaji bez tačnog datuma — stoje na oku dok im ne odrediš dan. */
export function Undated({ wide = false }: { wide?: boolean }) {
  const raw = useKind<FloatingData>('floating')
  const items = [...raw].sort((a, b) => (a.data.order ?? 1e9) - (b.data.order ?? 1e9) || a.updated_at.localeCompare(b.updated_at))
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const drop = (targetId: string) => {
    if (!dragId || dragId === targetId) return
    const ids = items.map((i) => i.id).filter((id) => id !== dragId)
    ids.splice(ids.indexOf(targetId), 0, dragId)
    ids.forEach((id, i) => {
      const cur = items.find((x) => x.id === id)
      if (cur && cur.data.order !== i) store.update<FloatingData>(id, (d) => ({ ...d, order: i }))
    })
  }
  const cats = useKind<Category>('category')
  const catMap = new Map(cats.map((c) => [c.id, c.data]))
  const sortedCats = [...cats].sort((a, b) => a.data.order - b.data.order)
  const [open, setOpen] = useState(false)
  const [catId, setCatId] = useState('')
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState('')
  const [dating, setDating] = useState<string | null>(null)

  const add = () => {
    const c = catMap.get(catId)
    const t = title.trim() || c?.name
    if (!t) return
    store.put<FloatingData>('floating', { title: t, categoryId: catId || undefined, when: when.trim() || undefined, order: items.length })
    setTitle('')
    setWhen('')
    setCatId('')
    setOpen(false)
  }

  const setDate = (id: string, f: FloatingData, date: string) => {
    if (!date) return
    store.put<EventData>('event', { title: f.title, categoryId: f.categoryId, date, repeat: 'none', remindBefore: [] })
    store.remove(id)
    setDating(null)
  }

  return (
    <Card className={wide ? 'p-3 mt-2' : 'p-3 mt-3'}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold">Bez tačnog datuma</span>
        <button onClick={() => setOpen(!open)} className="text-ink-faint hover:text-ink" title="Dodaj">
          {open ? <X size={16} /> : <Plus size={16} />}
        </button>
      </div>

      {open && (
        <div className={wide ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 mb-3 items-center' : 'space-y-1.5 mb-3'}>
          <select className="w-full text-sm py-1" value={catId} onChange={(e) => setCatId(e.target.value)}>
            <option value="">Događaj…</option>
            {sortedCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.data.name}
              </option>
            ))}
          </select>
          <input className="w-full text-sm py-1" placeholder="Naziv (npr. Popravni Z1)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input
            className="w-full text-sm py-1"
            placeholder="Otprilike kada (npr. kraj semestra)"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
          <Button variant="primary" className="w-full py-1 text-sm" onClick={add} disabled={!title.trim() && !catId}>
            Dodaj
          </Button>
        </div>
      )}

      {items.length === 0 && !open ? (
        <div className="text-xs text-ink-faint">Ništa. Klikni + kad znaš nešto otprilike.</div>
      ) : (
        <div className={wide ? 'flex flex-wrap gap-2' : 'space-y-1.5'}>
          {items.map((it) => {
            const c = it.data.categoryId ? catMap.get(it.data.categoryId) : undefined
            return (
              <div
                key={it.id}
                draggable
                onDragStart={(e) => {
                  setDragId(it.id)
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  setOverId(it.id)
                }}
                onDragLeave={() => setOverId((o) => (o === it.id ? null : o))}
                onDrop={(e) => {
                  e.preventDefault()
                  drop(it.id)
                  setDragId(null)
                  setOverId(null)
                }}
                onDragEnd={() => {
                  setDragId(null)
                  setOverId(null)
                }}
                title="Prevuci da promeniš redosled"
                className={cx(
                  'rounded-lg border px-2 py-1.5 cursor-grab active:cursor-grabbing',
                  wide && 'min-w-[160px] max-w-[280px]',
                  overId === it.id && dragId !== it.id ? 'border-accent border-t-4' : 'border-line',
                  dragId === it.id && 'opacity-40',
                )}
              >
                <div className="flex items-start gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5" style={{ background: c?.color ?? '#94a3b8' }} />
                  <div className="flex-1 min-w-0 text-sm leading-snug">
                    <span className="font-semibold">{it.data.title}</span>
                    {c && c.name !== it.data.title && <span className="text-ink-soft"> {c.name}</span>}
                    {it.data.when && <div className="text-xs text-ink-faint">{it.data.when}</div>}
                  </div>
                  <button title="Odredi datum" className="text-ink-faint hover:text-ink mt-0.5" onClick={() => setDating(dating === it.id ? null : it.id)}>
                    <CalendarPlus size={15} />
                  </button>
                  <button title="Obriši" className="text-ink-faint hover:text-rose-600 mt-0.5" onClick={() => store.remove(it.id)}>
                    <X size={15} />
                  </button>
                </div>
                {dating === it.id && (
                  <input type="date" className="w-full text-sm py-1 mt-1.5" autoFocus onChange={(e) => setDate(it.id, it.data, e.target.value)} />
                )}
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
