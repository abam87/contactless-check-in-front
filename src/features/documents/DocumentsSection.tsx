import { useRef, useState } from 'react'
import { useRefreshCheckins } from '@/api/queries'
import type { CheckinWithDocuments } from '@/api/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DocumentsList } from './DocumentsList'
import { DocumentViewer } from './DocumentViewer'
import { UploadDocumentForm } from './UploadDocumentForm'

const LINK_RETRY_PAUSE_MS = 60_000

interface DocumentsSectionProps {
  checkin: CheckinWithDocuments
  /** Решение из просмотра документа; передаются, только пока заезд на проверке. */
  onAccept?: () => void
  onReject?: () => void
}

export function DocumentsSection({ checkin, onAccept, onReject }: DocumentsSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  // Часть файлов не загрузилась: форма остаётся с сообщением, чтобы их можно было отправить заново.
  const [uploadUnfinished, setUploadUnfinished] = useState(false)
  // Форма загрузки нужна, только пока у заезда нет ни одного документа.
  const showUpload = checkin.documents.length === 0 || uploadUnfinished
  const refreshCheckins = useRefreshCheckins()
  const lastRetryAt = useRef(0)

  /**
   * Ссылка на файл временная. Если файл не открылся, карточка перечитывается за свежей ссылкой, но не
   * чаще раза в минуту: если не открылась и свежая, дело не в сроке, и опрашивать бэкенд по кругу незачем.
   */
  function onLinkFailed() {
    if (Date.now() - lastRetryAt.current < LINK_RETRY_PAUSE_MS) return
    lastRetryAt.current = Date.now()
    void refreshCheckins()
  }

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
        <DocumentsList
          documents={checkin.documents}
          onOpen={setOpenIndex}
          onLinkFailed={onLinkFailed}
        />
        {showUpload && (
          <UploadDocumentForm bookingId={checkin.booking_id} onUnfinished={setUploadUnfinished} />
        )}
      </CardContent>
      <DocumentViewer
        checkin={checkin}
        index={openIndex}
        onIndexChange={setOpenIndex}
        onLinkFailed={onLinkFailed}
        onAccept={onAccept}
        onReject={onReject}
      />
    </Card>
  )
}
