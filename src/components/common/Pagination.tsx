import { Button } from '@/components/ui/button'

interface PaginationProps {
  total: number
  page: number
  pageSize: number
  onChange: (page: number) => void
}

export function Pagination({ total, page, pageSize, onChange }: PaginationProps) {
  if (total === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  return (
    <nav aria-label="Страницы" className="flex items-center justify-between gap-4">
      <p className="text-muted-foreground tabular-nums">
        {from}–{to} из {total}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Назад
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={to >= total}
          onClick={() => onChange(page + 1)}
        >
          Вперёд
        </Button>
      </div>
    </nav>
  )
}
