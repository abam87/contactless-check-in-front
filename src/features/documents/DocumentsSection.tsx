import { useState } from 'react'
import { useRefreshCheckins } from '@/api/queries'
import type { CheckinWithDocuments } from '@/api/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DocumentsList } from './DocumentsList'
import { DocumentViewer } from './DocumentViewer'
import { UploadDocumentForm } from './UploadDocumentForm'

interface DocumentsSectionProps {
  checkin: CheckinWithDocuments
  /** Решение из просмотра документа; передаются, только пока заезд на проверке. */
  onAccept?: () => void
  onReject?: () => void
}

export function DocumentsSection({ checkin, onAccept, onReject }: DocumentsSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  // Форма загрузки нужна, только если у заезда нет документов. Решается один раз, при открытии карточки:
  // пока паспортистка в ней, форма не исчезает — можно загрузить документы нескольких типов подряд.
  const [showUpload] = useState(() => checkin.documents.length === 0)
  const refreshCheckins = useRefreshCheckins()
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
      <CardContent className="flex flex-col gap-5">
        <DocumentsList documents={checkin.documents} onOpen={setOpenIndex} />
        {showUpload && <UploadDocumentForm bookingId={checkin.booking_id} />}
      </CardContent>
      <DocumentViewer
        checkin={checkin}
        index={openIndex}
        onIndexChange={setOpenIndex}
        // Ссылки на файлы временные. Если документ не открылся, «Попробовать снова» перечитывает карточку
        // за свежими; сам кабинет карточку ради ссылок не перезапрашивает.
        onRetry={() => void refreshCheckins()}
        onAccept={onAccept}
        onReject={onReject}
      />
    </Card>
  )
}
