import { useState } from 'react'
import { store, useKind } from '../lib/store'
import type { SubjectData } from '../lib/types'
import { iso } from '../lib/dates'
import { Button, Modal, cx } from './kit'

/** Izaberi nepoložen predmet i ocenu → predmet postaje položen (ESPB i prosek se sami računaju). */
export function PassSubject({ open, onClose }: { open: boolean; onClose: () => void }) {
  const subjects = useKind<SubjectData>('subject')
    .filter((s) => s.data.status !== 'polozen')
    .sort((a, b) => a.data.name.localeCompare(b.data.name))
  const [sel, setSel] = useState<string | null>(null)
  const close = () => {
    setSel(null)
    onClose()
  }
  const pass = (grade: number) => {
    if (!sel) return
    store.update<SubjectData>(sel, (d) => ({ ...d, status: 'polozen', grade, passedOn: iso() }))
    close()
  }
  const chosen = subjects.find((s) => s.id === sel)
  return (
    <Modal open={open} onClose={close} title={chosen ? `Ocena · ${chosen.data.name}` : 'Položen ispit'}>
      {!chosen ? (
        subjects.length === 0 ? (
          <p className="text-ink-soft">Nema nepoloženih predmeta.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[60vh] overflow-y-auto">
            {subjects.map((s) => (
              <button
                key={s.id}
                onClick={() => setSel(s.id)}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-line hover:border-ink text-left"
              >
                <span className="truncate">{s.data.name}</span>
                <span className="text-xs text-ink-faint tabular shrink-0">{s.data.espb} ESPB</span>
              </button>
            ))}
          </div>
        )
      ) : (
        <>
          <div className="grid grid-cols-5 gap-2">
            {[6, 7, 8, 9, 10].map((g) => (
              <Button key={g} className="py-4 text-lg" onClick={() => pass(g)}>
                {g}
              </Button>
            ))}
          </div>
          <button className={cx('text-sm text-ink-faint hover:text-ink mt-3')} onClick={() => setSel(null)}>
            ← drugi predmet
          </button>
        </>
      )}
    </Modal>
  )
}
