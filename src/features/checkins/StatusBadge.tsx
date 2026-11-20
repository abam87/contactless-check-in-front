import type { CheckinStatus } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { STATUS_LABELS, STATUS_VARIANTS } from './statuses'

export function StatusBadge({ status }: { status: CheckinStatus }) {
  return (
    <Badge variant={STATUS_VARIANTS[status]} className="gap-1.5 px-3 py-1 text-sm">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {STATUS_LABELS[status]}
    </Badge>
  )
}
