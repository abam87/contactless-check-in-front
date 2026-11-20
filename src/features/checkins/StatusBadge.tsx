import type { CheckinStatus } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { STATUS_LABELS, STATUS_VARIANTS } from './statuses'

export function StatusBadge({ status }: { status: CheckinStatus }) {
  return <Badge variant={STATUS_VARIANTS[status]}>{STATUS_LABELS[status]}</Badge>
}
