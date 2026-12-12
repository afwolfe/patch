import * as React from 'react'
import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export function ToggleGroup({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  return (
    <ToggleGroupPrimitive.Root
      className={cn('flex w-full gap-1 rounded-control bg-raised p-1 data-[disabled]:opacity-50', className)}
      {...props}
    />
  )
}

export function ToggleGroupItem({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      className={cn(
        'min-h-10 flex-1 rounded-[calc(var(--radius-control)-4px)] px-3 text-base font-medium text-muted ' +
          'transition-[background-color,color,transform] duration-(--duration) ease-(--ease) active:scale-[0.97] ' +
          'data-[state=on]:bg-accent data-[state=on]:text-accent-foreground data-[state=on]:shadow-sm',
        className,
      )}
      {...props}
    />
  )
}
