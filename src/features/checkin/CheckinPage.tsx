import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { useCheckinQuery } from '@/api/queries'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorMessage } from '@/components/common/ErrorMessage'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/features/checkins/StatusBadge'
import { DocumentsSection } from '@/features/documents/DocumentsSection'
import { CheckinInfo } from './CheckinInfo'
import { StatusActions, type StatusActionsHandle } from './StatusActions'

/** 404 — такого заезда нет; 422 — в адресе не UUID. Для пользователя это одно и то же. */
function isNotFound(error: unknown) {
  return error instanceof ApiError && (error.status === 404 || error.status === 422)
}

export function CheckinPage() {
  const { bookingId = '' } = useParams()
  // key: при переходе на другой заезд («назад / вперёд» в браузере) комментарий начинается с нуля.
  return <CheckinCard key={bookingId} bookingId={bookingId} />
}

function CheckinCard({ bookingId }: { bookingId: string }) {
  const { data: checkin, error } = useCheckinQuery(bookingId)
  const statusActionsRef = useRef<StatusActionsHandle>(null)

  if (!checkin) {
    if (isNotFound(error)) {
      return (
        <EmptyState title="Заезд не найден">
          <Link href="/checkins">К списку</Link>
        </EmptyState>
      )
    }
    if (error) {
      return (
        <ErrorMessage action={<Link href="/checkins">К списку</Link>}>
          {error instanceof ApiError ? error.detail : 'Не удалось загрузить заезд'}
        </ErrorMessage>
      )
    }
    return (
      <div className="flex flex-col gap-5" aria-busy="true">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  const onModeration = checkin.status === 'checkin_on_moderation'

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Link href="/checkins" variant="muted" className="self-start text-sm">
          ← К списку
        </Link>
        <h1 className="text-2xl font-semibold">Заезд: {checkin.guest_name}</h1>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <StatusBadge status={checkin.status} />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CheckinInfo checkin={checkin} />
          </CardContent>
        </Card>

        <StatusActions ref={statusActionsRef} checkin={checkin} />
      </div>

      <DocumentsSection
        checkin={checkin}
        // Решение из просмотра документа идёт через панель: подтверждение и проверка причины в одном месте.
        onAccept={onModeration ? () => statusActionsRef.current?.accept() : undefined}
        onReject={onModeration ? () => statusActionsRef.current?.reject() : undefined}
      />
    </div>
  )
}
