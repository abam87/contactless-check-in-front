import type { ReactNode } from 'react'

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <p className="text-base font-medium">{title}</p>
      {children && <div className="text-muted-foreground">{children}</div>}
    </div>
  )
}
