import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { useCheckinQuery } from '@/api/queries'
import type { CheckinWithDocuments } from '@/api/types'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorMessage } from '@/components/common/ErrorMessage'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/features/checkins/StatusBadge'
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
      <div className="flex flex-col gap-5" data-testid="checkin-skeleton">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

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

      <DocumentsPlaceholder checkin={checkin} />
    </div>
  )
}

/** Временно, до Task 7: там появится `DocumentsSection` с загрузкой, в Task 8 — превью и просмотр. */
function DocumentsPlaceholder({ checkin }: { checkin: CheckinWithDocuments }) {
  return (
    <Card role="region" aria-labelledby="documents-title">
      <CardHeader>
        <CardTitle id="documents-title" className="text-lg">
          Документы{' '}
          <span className="font-normal text-muted-foreground tabular-nums">
            {checkin.documents.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {checkin.documents.length === 0 ? (
          <p className="text-muted-foreground">Документов пока нет</p>
        ) : (
          <ul className="grid gap-2">
            {checkin.documents.map((document) => (
              <li key={document.s3_key}>{document.filename}</li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
