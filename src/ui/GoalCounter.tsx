import { RotateCcw } from 'lucide-react'
import { counterState, resetCounter } from '../lib/goals'
import type { GoalData } from '../lib/types'

/** „Fokus: X dana · Rekord: Y dana“ + Reset (sa potvrdom). */
export function GoalCounter({ id, data, compact }: { id: string; data: GoalData; compact?: boolean }) {
  const c = counterState(data)
  if (!c) return null
  return (
    <div className={compact ? 'flex items-center gap-2 mt-1.5 text-xs whitespace-nowrap' : 'flex items-center gap-3 mt-3 text-sm'}>
      <span className="tabular">
        <span className="text-ink-faint">{c.label}: </span>
        <b>
          {c.started
            ? compact
              ? `${c.days} d`
              : `${c.days} ${c.days === 1 ? 'dan' : 'dana'}`
            : compact
              ? 'od 1.1.'
              : 'kreće 1. januara'}
        </b>
      </span>
      <span className="tabular text-ink-faint">
        Rekord: <b className="text-ink-soft">{!c.started ? (compact ? 'od 1.1.' : 'od 1. januara') : compact ? `${c.best} d` : `${c.best} dana`}</b>
      </span>
      <button
        title="Reset — brojač kreće od 0, rekord ostaje"
        className="ml-auto text-ink-faint hover:text-rose-600 inline-flex items-center gap-1"
        onClick={(e) => {
          e.stopPropagation()
          if (confirm(`Resetovati „${c.label}“? Brojač kreće od 0, rekord (${c.best} dana) ostaje.`)) resetCounter(id)
        }}
      >
        <RotateCcw size={compact ? 12 : 14} />
        {!compact && 'Reset'}
      </button>
    </div>
  )
}
