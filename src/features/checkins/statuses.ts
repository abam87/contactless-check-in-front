import type { CheckinStatus } from '@/api/types'

export const STATUS_LABELS: Record<CheckinStatus, string> = {
  docs_waiting: 'Ждём документы',
  checkin_on_moderation: 'На проверке',
  checkin_accepted: 'Принят',
  checkin_rejected: 'Отклонён',
}

export const STATUS_VARIANTS = {
  docs_waiting: 'neutral',
  checkin_on_moderation: 'warning',
  checkin_accepted: 'success',
  checkin_rejected: 'danger',
} as const satisfies Record<CheckinStatus, string>

/** Порядок как в работе паспортистки: сначала то, что ждёт её решения. */
const STATUS_ORDER: CheckinStatus[] = [
  'checkin_on_moderation',
  'docs_waiting',
  'checkin_accepted',
  'checkin_rejected',
]

export const STATUS_OPTIONS: { value: CheckinStatus | ''; label: string }[] = [
  { value: '', label: 'Все' },
  ...STATUS_ORDER.map((value) => ({ value, label: STATUS_LABELS[value] })),
]

export function isCheckinStatus(value: string): value is CheckinStatus {
  return value in STATUS_LABELS
}
