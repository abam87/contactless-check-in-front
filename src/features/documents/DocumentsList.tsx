import { FileText } from 'lucide-react'
import { useState } from 'react'
import type { CheckinDocument } from '@/api/types'
import { documentTypeLabel } from './documentTypes'

interface DocumentsListProps {
  documents: CheckinDocument[]
  onOpen: (index: number) => void
  /** Файл по ссылке не открылся: ссылка могла устареть. */
  onLinkFailed: () => void
}

/** Плитки документов: миниатюра, тип и имя файла. Клик открывает документ в просмотре. */
export function DocumentsList({ documents, onOpen, onLinkFailed }: DocumentsListProps) {
  if (documents.length === 0) {
    return <p className="text-muted-foreground">Документов пока нет</p>
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {documents.map((document, index) => {
        const type = documentTypeLabel(document.document_type)
        return (
          <li key={index} className="min-w-0">
            <button
              type="button"
              aria-label={`Открыть ${document.filename}`}
              onClick={() => onOpen(index)}
              className="flex w-full min-w-0 cursor-pointer flex-col gap-2 rounded-lg border p-3 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {/* key: у новой ссылки (после перечитывания карточки) загрузка пробуется заново. */}
              <Preview key={document.s3_link} document={document} onLinkFailed={onLinkFailed} />
              {/* Подписи в одну строку с обрезкой: плитки одного размера, полный текст — в подсказке и в просмотре. */}
              <span className="w-full truncate font-medium" title={type}>
                {type}
              </span>
              <span
                className="w-full truncate text-sm text-muted-foreground"
                title={document.filename}
              >
                {document.filename}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const PREVIEW_BOX =
  'flex aspect-[4/3] w-full items-center justify-center rounded-md bg-muted text-sm text-muted-foreground'

function Preview({
  document,
  onLinkFailed,
}: {
  document: CheckinDocument
  onLinkFailed: () => void
}) {
  const [broken, setBroken] = useState(false)

  if (!document.content_type.startsWith('image/')) {
    return (
      <span className={PREVIEW_BOX}>
        <FileText aria-hidden="true" className="size-10" />
      </span>
    )
  }
  if (broken) return <span className={PREVIEW_BOX}>Просмотр недоступен</span>
  return (
    <img
      src={document.s3_link}
      alt=""
      loading="lazy"
      className="aspect-[4/3] w-full rounded-md bg-muted object-cover"
      onError={() => {
        setBroken(true)
        onLinkFailed()
      }}
    />
  )
}
