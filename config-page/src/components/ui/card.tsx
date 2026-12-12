import * as React from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: React.ComponentProps<'section'>) {
  return <section className={cn('overflow-hidden rounded-card bg-card shadow-card', className)} {...props} />
}

export function CardLabel({ className, ...props }: React.ComponentProps<'h2'>) {
  return (
    <h2
      className={cn('px-5 pt-6 pb-2 text-xs font-semibold tracking-[0.08em] text-muted uppercase', className)}
      {...props}
    />
  )
}
