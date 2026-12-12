import * as React from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'min-h-touch w-full rounded-control border border-transparent bg-raised px-4 text-base text-foreground ' +
          'placeholder:text-disabled transition-[border-color,box-shadow] duration-(--duration) ease-(--ease) ' +
          'focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ' +
          'disabled:cursor-not-allowed disabled:text-disabled disabled:opacity-70',
        className,
      )}
      {...props}
    />
  )
}
