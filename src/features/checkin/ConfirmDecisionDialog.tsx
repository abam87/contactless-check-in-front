import type { CheckinOut } from '@/api/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type Decision = 'checkin_accepted' | 'checkin_rejected'

const TITLES: Record<Decision, string> = {
  checkin_accepted: 'Принять заселение?',
  checkin_rejected: 'Отклонить заселение?',
}

interface ConfirmDecisionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  decision: Decision
  checkin: CheckinOut
  /** Комментарий, который уйдёт вместе с решением: при отклонении это причина. Пустой не показывается. */
  comment: string
  isPending: boolean
  onConfirm: () => void
}

/** Решение необратимо (бэкенд меняет статус только из «На проверке»), поэтому запрос уходит только отсюда. */
export function ConfirmDecisionDialog({
  open,
  onOpenChange,
  decision,
  checkin,
  comment,
  isPending,
  onConfirm,
}: ConfirmDecisionDialogProps) {
  return (
    // Пока запрос в пути, диалог не закрыть: иначе неясно, ушло решение или нет.
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{TITLES[decision]}</DialogTitle>
          <DialogDescription className="text-base">
            Изменить решение потом нельзя.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid gap-3">
          <div>
            <dt className="text-sm text-muted-foreground">Гость</dt>
            <dd className="font-semibold">{checkin.guest_name}</dd>
          </div>
          {/* При принятии тоже: комментарий уходит с любым решением, и исправить его потом нельзя. */}
          {comment && (
            <div>
              <dt className="text-sm text-muted-foreground">
                {decision === 'checkin_rejected' ? 'Причина' : 'Комментарий'}
              </dt>
              <dd className="whitespace-pre-line">{comment}</dd>
            </div>
          )}
        </dl>
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button disabled={isPending} onClick={onConfirm}>
            Подтвердить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
