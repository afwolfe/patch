import * as React from 'react'
import { Slider as SliderPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Slider({ className, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
  return (
    <SliderPrimitive.Root
      className={cn('relative flex h-touch w-full touch-none items-center select-none data-[disabled]:opacity-50', className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-pill bg-raised">
        <SliderPrimitive.Range className="absolute h-full bg-accent" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        className={
          'block size-7 rounded-pill border-2 border-accent bg-white shadow-card ' +
          'transition-transform duration-(--duration) ease-(--ease) active:scale-110 focus-visible:ring-4 focus-visible:ring-accent/40 focus-visible:outline-none'
        }
      />
    </SliderPrimitive.Root>
  )
}
