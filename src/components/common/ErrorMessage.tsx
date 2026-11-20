import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function ErrorMessage({
  children,
  action,
  className,
}: {
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-2 rounded-lg bg-danger-soft px-4 py-3 text-danger-foreground',
        className,
      )}
    >
      <div>{children}</div>
      {action}
    </div>
  )
}
