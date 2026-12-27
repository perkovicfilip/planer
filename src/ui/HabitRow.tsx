import { TARGET_PCT, type HabitStat } from '../lib/habits'
import { progressColor } from '../lib/goals'
import { cx } from './kit'

/** Prikaz jedne navike (procenat, urađeno/planirano, godišnje). Isti svuda. */
export function HabitRow({ s, onClick }: { s: HabitStat; onClick?: () => void }) {
  const ok = s.pct !== null && s.pct >= TARGET_PCT
  const col = s.pct === null ? undefined : ok ? '#16a34a' : progressColor(Math.min(100, (s.pct / TARGET_PCT) * 100))
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={cx('block w-full text-left', onClick && 'rounded-lg -m-1.5 p-1.5 hover:bg-paper-sunk/60')}>
      <div className="flex items-baseline gap-2">
        <span className="font-semibold flex-1 min-w-0 truncate">{s.name}</span>
        <span className="text-xs text-ink-faint tabular">{s.started ? `${s.done}/${s.planned}` : ''}</span>
        <span className={cx('tabular font-semibold w-20 text-right whitespace-nowrap', ok && 'text-emerald-600')} style={ok ? undefined : { color: col }}>
          {!s.started ? 'od 1.1.' : s.pct === null ? '—' : `${ok ? '✓ ' : ''}${s.pct}%`}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-paper-sunk overflow-hidden mt-1">
        <div className="h-full rounded-full" style={{ width: `${s.pct ?? 0}%`, background: col ?? 'transparent' }} />
      </div>
      <div className="text-xs text-ink-faint tabular mt-0.5">
        godišnje {s.year.done} od {s.year.planned} (min. {s.year.min}) · cilj ≥{TARGET_PCT}%
      </div>
    </Tag>
  )
}
