import type { ReactNode } from 'react'
import { useHotelName } from '@/api/queries'
import type { CheckinWithDocuments } from '@/api/types'
import { formatDateTime } from '@/lib/format'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[6rem_1fr] sm:gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </div>
  )
}

export function CheckinInfo({ checkin }: { checkin: CheckinWithDocuments }) {
  const hotelName = useHotelName()
  return (
    <dl className="grid gap-3">
      <Row label="Телефон">
        <span className="tabular-nums">{checkin.guest_phone}</span>
      </Row>
      <Row label="Почта">{checkin.guest_mail}</Row>
      <Row label="Отель">{hotelName(checkin.hotel_id)}</Row>
      <Row label="Номер">{checkin.room_id ?? 'Не назначен'}</Row>
      <Row label="Гости">{checkin.guests_number}</Row>
      <Row label="Дети">{checkin.children}</Row>
      <Row label="Заезд">
        <span className="tabular-nums">{formatDateTime(checkin.check_in)}</span>
      </Row>
      <Row label="Выезд">
        <span className="tabular-nums">{formatDateTime(checkin.check_out)}</span>
      </Row>
      {checkin.status_comment && (
        <Row label="Комментарий к статусу">
          <span className="whitespace-pre-line">{checkin.status_comment}</span>
        </Row>
      )}
    </dl>
  )
}
