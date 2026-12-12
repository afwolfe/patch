import * as React from 'react'
import { Switch as SwitchPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'group relative inline-flex h-8 w-14 shrink-0 items-center rounded-pill bg-raised p-1 ' +
          'transition-colors duration-(--duration) ease-(--ease) data-[state=checked]:bg-accent ' +
          'disabled:cursor-not-allowed disabled:opacity-50 before:absolute before:-inset-2 before:content-[""]',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'block size-6 rounded-pill bg-white shadow-sm transition-transform duration-(--duration) ease-(--ease) ' +
            'group-active:scale-x-110 data-[state=checked]:translate-x-6',
        )}
      />
    </SwitchPrimitive.Root>
  )
}
