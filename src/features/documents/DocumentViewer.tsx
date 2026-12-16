import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import type { CheckinDocument, CheckinWithDocuments } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { DecisionButtons } from '@/features/checkin/DecisionButtons'
import { formatDateTime } from '@/lib/format'
import { DocumentImage } from './DocumentImage'
import { documentTypeLabel, isImage } from './documentTypes'

const ZOOM_STEPS = [1, 1.5, 2, 3]

interface DocumentViewerProps {
  checkin: CheckinWithDocuments
  /** Какой документ открыт; `null` — просмотр закрыт. */
  index: number | null
  onIndexChange: (index: number | null) => void
  /** Документ не открылся: взять свежие ссылки на файлы. */
  onRetry: () => void
  /** Кнопки решения показываются, только если переданы оба обработчика. */
  onAccept?: () => void
  onReject?: () => void
}

/** Просмотр документа рядом с данными брони: здесь паспорт сверяют с заездом. */
export function DocumentViewer({
  checkin,
  index,
  onIndexChange,
  onRetry,
  onAccept,
  onReject,
}: DocumentViewerProps) {
  // Решение передаётся панели, когда просмотр уже закрыт: пока он открыт, фокус нельзя увести наружу,
  // а «Отклонить» должно поставить его в поле причины.
  const pendingDecision = useRef<(() => void) | null>(null)
  const documents = checkin.documents
  const document = index === null ? undefined : documents[index]
  if (index === null || !document) return null

  const last = documents.length - 1

  function decide(callback: () => void) {
    pendingDecision.current = callback
    onIndexChange(null)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onIndexChange(null)}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          if (!pendingDecision.current) return
          event.preventDefault() // фокус не возвращается на плитку документа
          pendingDecision.current()
          pendingDecision.current = null
        }}
        className="grid h-[92vh] max-w-[min(96vw,1400px)] grid-rows-[1fr_auto] gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,1400px)] lg:grid-cols-[1fr_300px] lg:grid-rows-1"
      >
        {/* key: поворот и масштаб начинаются заново у другого документа, но переживают перечитывание карточки. */}
        <DocumentArea
          key={index}
          document={document}
          onRetry={onRetry}
          navigation={
            <>
              <ToolButton
                label="Предыдущий документ"
                icon={ChevronLeft}
                disabled={index === 0}
                onClick={() => onIndexChange(index - 1)}
              />
              <span className="tabular-nums">
                {index + 1} из {documents.length}
              </span>
              <ToolButton
                label="Следующий документ"
                icon={ChevronRight}
                disabled={index === last}
                onClick={() => onIndexChange(index + 1)}
              />
            </>
          }
        />

        <aside className="flex flex-col gap-5 overflow-auto border-t p-6 lg:border-t-0 lg:border-l">
          <DialogTitle className="text-xl text-brand-dark">Данные брони</DialogTitle>
          <DialogDescription className="sr-only">
            Документ гостя и данные заезда для сверки
          </DialogDescription>
          <dl className="grid gap-3">
            <Field label="Гость">{checkin.guest_name}</Field>
            <Field label="Телефон">{checkin.guest_phone}</Field>
            <Field label="Заезд">{formatDateTime(checkin.check_in)}</Field>
            <Field label="Выезд">{formatDateTime(checkin.check_out)}</Field>
            <Field label="Гости">{checkin.guests_number}</Field>
            <Field label="Дети">{checkin.children}</Field>
            <Field label="Тип документа">{documentTypeLabel(document.document_type)}</Field>
            <Field label="Файл">{document.filename}</Field>
          </dl>
          {onAccept && onReject && (
            <DecisionButtons
              className="mt-auto"
              onAccept={() => decide(onAccept)}
              onReject={() => decide(onReject)}
            />
          )}
        </aside>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-medium wrap-anywhere">{children}</dd>
    </div>
  )
}

function ToolButton({
  label,
  icon: Icon,
  ...props
}: { label: string; icon: LucideIcon } & React.ComponentProps<typeof Button>) {
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={label} title={label} {...props}>
      <Icon aria-hidden="true" />
    </Button>
  )
}

/** Панель инструментов и сам документ. Картинку можно повернуть и увеличить; PDF показывает браузер. */
function DocumentArea({
  document,
  navigation,
  onRetry,
}: {
  document: CheckinDocument
  navigation: ReactNode
  onRetry: () => void
}) {
  const [angle, setAngle] = useState(0)
  const [zoomStep, setZoomStep] = useState(0)
  const [frameKey, setFrameKey] = useState(0)
  const zoom = ZOOM_STEPS[zoomStep]
  const image = isImage(document)

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b px-3 py-2 pr-12 lg:pr-3">
        {navigation}
        {!image && (
          // Рамка не сообщает, открылся ли PDF, поэтому кнопка есть всегда.
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => {
              setFrameKey(frameKey + 1)
              onRetry()
            }}
          >
            Попробовать снова
          </Button>
        )}
        {image && (
          <div className="ml-auto flex items-center gap-1">
            <ToolButton
              label="Повернуть влево"
              icon={RotateCcw}
              onClick={() => setAngle(angle - 90)}
            />
            <ToolButton
              label="Повернуть вправо"
              icon={RotateCw}
              onClick={() => setAngle(angle + 90)}
            />
            <ToolButton
              label="Уменьшить"
              icon={ZoomOut}
              disabled={zoomStep === 0}
              onClick={() => setZoomStep(zoomStep - 1)}
            />
            <span className="w-14 text-center tabular-nums">{zoom * 100} %</span>
            <ToolButton
              label="Увеличить"
              icon={ZoomIn}
              disabled={zoomStep === ZOOM_STEPS.length - 1}
              onClick={() => setZoomStep(zoomStep + 1)}
            />
          </div>
        )}
      </div>

      <div className="@container-[size] min-h-0 flex-1 overflow-auto bg-muted">
        {image ? (
          // key: у новой ссылки (после перечитывания карточки) загрузка пробуется заново.
          <DocumentImage
            key={document.s3_link}
            document={document}
            angle={angle}
            zoom={zoom}
            onRetry={onRetry}
          />
        ) : (
          <iframe
            // key: «Попробовать снова» загружает рамку заново, даже если ссылка осталась прежней.
            key={frameKey}
            src={document.s3_link}
            title={document.filename}
            className="h-full w-full"
          />
        )}
      </div>
    </div>
  )
}
