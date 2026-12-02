import { cn } from '@/lib/utils'
import { STATUS_TABS, type StatusTab } from './statuses'
import type { StatusCounts } from './useStatusCounts'

interface StatusTabsProps {
  value: StatusTab
  counts: StatusCounts
  onChange: (tab: StatusTab) => void
}

/** Статусы вкладками со счётчиками: сколько ждёт проверки, видно сразу при открытии. */
export function StatusTabs({ value, counts, onChange }: StatusTabsProps) {
  return (
    <div role="group" aria-label="Статус" className="flex flex-wrap gap-x-7 border-b">
      {STATUS_TABS.map((tab) => {
        const active = value === tab.value
        const count = counts[tab.value]
        // Пустую вкладку приглушаем, чтобы взгляд шёл к тем, где есть заезды.
        const empty = count === 0 && !active
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              // Нижняя граница вкладки ложится на линию под рядом; у выбранной она золотая.
              '-mb-px inline-flex h-12 cursor-pointer items-center gap-2 rounded-t-sm border-b-[3px] border-transparent font-semibold transition-colors outline-none',
              'hover:border-accent-border focus-visible:ring-[3px] focus-visible:ring-ring/50',
              active && 'border-brand hover:border-brand',
              empty && 'font-medium text-muted-foreground',
            )}
          >
            {tab.label}
            {count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-2.5 py-px text-sm tabular-nums',
                  active && 'bg-brand text-white',
                  !active && !empty && 'bg-muted text-muted-foreground',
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
