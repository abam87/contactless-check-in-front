import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { pageItems } from './pageItems'

interface PaginationProps {
  total: number
  page: number
  pageSize: number
  onChange: (page: number) => void
}

export function Pagination({ total, page, pageSize, onChange }: PaginationProps) {
  if (total === 0) return null
  const pageCount = Math.ceil(total / pageSize)
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <nav aria-label="Страницы" className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-muted-foreground tabular-nums">
        {from}–{to} из {total}
      </p>
      {pageCount > 1 && (
        <ul className="flex flex-wrap items-center gap-1">
          <ArrowButton
            label="Предыдущая страница"
            icon={ChevronLeft}
            disabled={page <= 1}
            onClick={() => onChange(page - 1)}
          />
          {pageItems(page, pageCount).map((item, index) =>
            item === 'gap' ? (
              <li key={`gap-${index}`} className="px-1 text-muted-foreground">
                …
              </li>
            ) : (
              <li key={item}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Страница ${item}`}
                  aria-current={item === page ? 'page' : undefined}
                  onClick={() => onChange(item)}
                  className={cn(
                    'w-auto min-w-9 px-2 font-normal text-muted-foreground tabular-nums',
                    item === page &&
                      'bg-secondary font-semibold text-foreground hover:bg-secondary hover:text-foreground',
                  )}
                >
                  {item}
                </Button>
              </li>
            ),
          )}
          <ArrowButton
            label="Следующая страница"
            icon={ChevronRight}
            disabled={page >= pageCount}
            onClick={() => onChange(page + 1)}
          />
        </ul>
      )}
    </nav>
  )
}

interface ArrowButtonProps {
  label: string
  icon: LucideIcon
  disabled: boolean
  onClick: () => void
}

function ArrowButton({ label, icon: Icon, disabled, onClick }: ArrowButtonProps) {
  return (
    <li>
      <Button
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
      >
        <Icon aria-hidden="true" />
      </Button>
    </li>
  )
}
