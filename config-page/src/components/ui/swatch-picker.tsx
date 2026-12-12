import { RadioGroup } from 'radix-ui'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface Swatch {
  value: string
  label: string
  /** Pebble palette color, shown as the swatch fill. These are data, not theme. */
  hex: string
}

export function SwatchPicker({
  swatches,
  value,
  onValueChange,
  disabled,
  'aria-label': ariaLabel,
}: {
  swatches: Swatch[]
  value: string
  onValueChange: (v: string) => void
  disabled?: boolean
  'aria-label'?: string
}) {
  return (
    <RadioGroup.Root
      aria-label={ariaLabel}
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      className="flex flex-wrap gap-3 data-[disabled]:opacity-50"
    >
      {swatches.map((s) => (
        <RadioGroup.Item
          key={s.value}
          value={s.value}
          aria-label={s.label}
          style={{ backgroundColor: s.hex }}
          className={cn(
            'relative grid size-12 place-items-center rounded-pill border-2 border-transparent ring-offset-2 ring-offset-card ' +
              'transition-[transform,box-shadow] duration-(--duration) ease-(--ease) active:scale-90 ' +
              'data-[state=checked]:ring-2 data-[state=checked]:ring-accent',
          )}
        >
          <RadioGroup.Indicator>
            <Check className="size-5 text-white drop-shadow" strokeWidth={3} />
          </RadioGroup.Indicator>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
