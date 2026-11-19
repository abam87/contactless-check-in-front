import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Link as RouterLink } from 'react-router-dom'

import { cn } from '@/lib/utils'

const linkVariants = cva(
  'rounded-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50',
  {
    variants: {
      variant: {
        default: 'text-primary underline-offset-4 hover:underline',
        muted: 'text-muted-foreground hover:text-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

type LinkProps = React.ComponentProps<'a'> & VariantProps<typeof linkVariants> & { href: string }

/** Внутренние пути (`/…`) идут через роутер без перезагрузки страницы, остальные — обычной ссылкой. */
function Link({ href, variant, className, ...props }: LinkProps) {
  const classes = cn(linkVariants({ variant }), className)
  if (href.startsWith('/')) {
    return <RouterLink to={href} data-slot="link" className={classes} {...props} />
  }
  return <a href={href} data-slot="link" className={classes} {...props} />
}

export { Link, linkVariants }
export type { LinkProps }
