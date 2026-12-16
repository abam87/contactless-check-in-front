import type { CheckinStatus } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { STATUS_LABELS, STATUS_VARIANTS } from './statuses'

const BADGE = 'px-3 py-1 text-sm font-semibold'

export function StatusBadge({ status }: { status: CheckinStatus }) {
  return (
    <Badge variant={STATUS_VARIANTS[status]} className={BADGE}>
      {STATUS_LABELS[status]}
    </Badge>
  )
}

/**
 * Отметка отменённой брони (`is_canceled`). Бэкенд отмену только хранит: заезд остаётся в своём статусе
 * и в очереди, решение по нему принять можно. Поэтому отметка стоит рядом со статусом и только предупреждает.
 */
export function CanceledBadge({ checkin }: { checkin: { is_canceled: boolean } }) {
  if (!checkin.is_canceled) return null
  return (
    <Badge variant="danger" className={BADGE}>
      Бронь отменена
    </Badge>
  )
}
