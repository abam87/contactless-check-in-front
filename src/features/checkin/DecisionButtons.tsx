import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface DecisionButtonsProps {
  onAccept: () => void
  onReject: () => void
  disabled?: boolean
  className?: string
}

/** «Отклонить» и «Принять»: одна и та же пара в панели решения и в просмотре документа. */
export function DecisionButtons({ onAccept, onReject, disabled, className }: DecisionButtonsProps) {
  return (
    <div className={cn('grid grid-cols-2 gap-3', className)}>
      <Button type="button" variant="outline-primary" disabled={disabled} onClick={onReject}>
        Отклонить
      </Button>
      <Button type="button" disabled={disabled} onClick={onAccept}>
        Принять
      </Button>
    </div>
  )
}
