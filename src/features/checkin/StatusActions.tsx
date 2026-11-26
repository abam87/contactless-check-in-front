import { useQueryClient } from '@tanstack/react-query'
import { useImperativeHandle, useRef, useState, type Ref } from 'react'
import { ApiError } from '@/api/client'
import { checkinsKeys, useUpdateStatusMutation } from '@/api/queries'
import type { CheckinOut } from '@/api/types'
import { ErrorMessage } from '@/components/common/ErrorMessage'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDecisionDialog, type Decision } from './ConfirmDecisionDialog'
import { appendReason, REJECT_REASONS } from './rejectReasons'

/** Команды для кнопок из просмотра документа (Task 8): подтверждение и проверка причины остаются здесь. */
export interface StatusActionsHandle {
  accept(): void
  reject(): void
}

interface StatusActionsProps {
  checkin: CheckinOut
  ref?: Ref<StatusActionsHandle>
}

const CONFLICT = 'Статус уже изменён другим сотрудником'
const NO_REASON = 'Укажите причину отклонения'
const MAX_COMMENT = 2000

/** Панель «Решение по заселению». Видна только в статусе «На проверке». */
export function StatusActions({ checkin, ref }: StatusActionsProps) {
  const queryClient = useQueryClient()
  const mutation = useUpdateStatusMutation(checkin.booking_id)
  const [comment, setComment] = useState('')
  const [reasonMissing, setReasonMissing] = useState(false)
  const [decision, setDecision] = useState<Decision | null>(null)
  const [error, setError] = useState<string | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const commentRef = useRef<HTMLTextAreaElement>(null)

  function accept() {
    setDecision('checkin_accepted')
  }

  function reject() {
    if (comment.trim()) {
      setDecision('checkin_rejected')
      return
    }
    setReasonMissing(true)
    panelRef.current?.scrollIntoView?.({ block: 'center' })
    commentRef.current?.focus()
  }

  useImperativeHandle(ref, () => ({ accept, reject }))

  function changeComment(value: string) {
    setComment(value)
    if (value.trim()) setReasonMissing(false)
  }

  function confirm() {
    if (!decision) return
    setError(null)
    mutation.mutate(
      { status: decision, comment: comment.trim() || null },
      {
        onSuccess: () => setDecision(null),
        onError: (failure) => {
          setDecision(null)
          if (failure instanceof ApiError && failure.status === 409) {
            setError(CONFLICT)
            void queryClient.invalidateQueries({
              queryKey: checkinsKeys.detail(checkin.booking_id),
            })
          } else {
            setError(failure instanceof ApiError ? failure.detail : 'Не удалось сохранить решение')
          }
        },
      },
    )
  }

  if (checkin.status !== 'checkin_on_moderation') {
    // После 409 карточка перечитана и статус уже чужой: панели нет, но причину отказа оставляем на экране.
    return error === CONFLICT ? <ErrorMessage>{error}</ErrorMessage> : null
  }

  return (
    <Card ref={panelRef}>
      <CardHeader>
        <CardTitle className="text-lg">Решение по заселению</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Причины отклонения</p>
          <div className="flex flex-wrap gap-2">
            {REJECT_REASONS.map((reason) => (
              <Button
                key={reason}
                type="button"
                variant="outline"
                size="sm"
                className="h-auto min-h-9 py-1.5 text-left whitespace-normal"
                onClick={() => changeComment(appendReason(comment, reason))}
              >
                {reason}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Textarea
            ref={commentRef}
            aria-label="Комментарий"
            aria-invalid={reasonMissing}
            aria-describedby={reasonMissing ? 'reject-reason-error' : undefined}
            placeholder="Комментарий"
            maxLength={MAX_COMMENT}
            value={comment}
            onChange={(event) => changeComment(event.target.value)}
            className="min-h-24 bg-card md:text-base"
          />
          {reasonMissing && (
            <p id="reject-reason-error" className="text-sm text-danger-foreground">
              {NO_REASON}
            </p>
          )}
        </div>

        {error && <ErrorMessage>{error}</ErrorMessage>}

        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            disabled={mutation.isPending}
            className="bg-danger-soft text-danger-foreground hover:bg-danger-soft/70"
            onClick={reject}
          >
            Отклонить
          </Button>
          <Button type="button" disabled={mutation.isPending} onClick={accept}>
            Принять
          </Button>
        </div>
      </CardContent>

      {decision && (
        <ConfirmDecisionDialog
          open
          onOpenChange={(open) => !open && setDecision(null)}
          decision={decision}
          checkin={checkin}
          comment={comment.trim()}
          isPending={mutation.isPending}
          onConfirm={confirm}
        />
      )}
    </Card>
  )
}
