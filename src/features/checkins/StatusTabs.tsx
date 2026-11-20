import type { StatusCounts } from '@/api/queries'
import type { CheckinStatus } from '@/api/types'
import { cn } from '@/lib/utils'
import { STATUS_OPTIONS } from './statuses'

interface StatusTabsProps {
  /** `undefined` — «Все». */
  value: CheckinStatus | undefined
  counts: StatusCounts
  onChange: (status: CheckinStatus | '') => void
}

/** Статусы вкладками со счётчиками: сколько ждёт проверки, видно сразу при открытии. */
export function StatusTabs({ value, counts, onChange }: StatusTabsProps) {
  return (
    <div role="group" aria-label="Статус" className="flex flex-wrap gap-2">
      {STATUS_OPTIONS.map((tab) => {
        const active = (value ?? '') === tab.value
        const count = counts[tab.value || 'all']
        // Пустую вкладку приглушаем, чтобы взгляд шёл к тем, где есть заезды.
        const empty = count === 0 && !active
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'inline-flex h-11 items-center gap-2 rounded-md border border-input bg-card px-4 font-medium transition-colors outline-none',
              'hover:bg-muted focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
              active &&
                'border-accent-border bg-accent font-semibold text-accent-foreground hover:bg-accent',
              empty && 'text-muted-foreground',
            )}
          >
            {tab.label}
            {count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-2.5 py-px text-sm tabular-nums',
                  active && 'bg-primary text-primary-foreground',
                  !active && !empty && 'bg-neutral-soft text-neutral-foreground',
                  empty && 'px-0',
                )}
              >
                {count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
