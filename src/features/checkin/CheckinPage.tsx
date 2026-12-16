import { Ban } from 'lucide-react'
import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import { ApiError, errorText } from '@/api/client'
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
          {errorText(error, 'Не удалось загрузить заезд')}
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
        <Link href="/checkins" className="self-start text-sm font-semibold">
          ← К списку
        </Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-3xl font-bold text-brand-dark">Заезд: {checkin.guest_name}</h1>
          <StatusBadge status={checkin.status} />
        </div>
      </div>

      {/* Бэкенд отмену только хранит: заезд остаётся в очереди, решение принять можно. Плашка предупреждает. */}
      {checkin.is_canceled && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-danger-soft px-4 py-3 font-semibold text-danger-foreground"
        >
          <Ban aria-hidden="true" className="size-5" />
          Бронь отменена
        </div>
      )}

      {/*
        Слева то, с чем работают: документы и решение. Справа данные брони — на широком экране блок
        прилипает и остаётся на виду при прокрутке. На узком экране данные брони идут первыми.
      */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
          <CardHeader>
            <CardTitle className="text-lg">Гость и бронь</CardTitle>
          </CardHeader>
          <CardContent>
            <CheckinInfo checkin={checkin} />
          </CardContent>
        </Card>

        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
          <DocumentsSection
            checkin={checkin}
            // Решение из просмотра документа идёт через панель: подтверждение и проверка причины в одном месте.
            onAccept={onModeration ? () => statusActionsRef.current?.accept() : undefined}
            onReject={onModeration ? () => statusActionsRef.current?.reject() : undefined}
          />
          <StatusActions ref={statusActionsRef} checkin={checkin} />
        </div>
      </div>
    </div>
  )
}
