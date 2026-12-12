import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex min-h-touch items-center justify-center gap-2 rounded-control px-5 text-base font-semibold select-none ' +
    'transition-[background-color,transform,opacity] duration-(--duration) ease-(--ease) active:scale-[0.97] ' +
    'disabled:pointer-events-none disabled:bg-raised disabled:text-disabled disabled:opacity-70',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-accent-foreground active:bg-accent-pressed',
        secondary: 'bg-raised text-foreground active:bg-border',
        outline: 'border border-border bg-transparent text-foreground active:bg-raised',
        ghost: 'bg-transparent text-muted active:bg-raised',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...props} />
}
