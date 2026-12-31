import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type ButtonHTMLAttributes } from 'react'

const variants = cva('inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors disabled:opacity-50', {
  variants: {
    variant: {
      default: 'bg-action text-on-action hover:bg-action-hover focus-visible:outline-brand',
      outline: 'border border-line bg-panel text-brand hover:border-brand hover:bg-tint',
      ghost: 'text-muted hover:bg-tint hover:text-brand',
    },
  },
  defaultVariants: { variant: 'default' },
})

const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof variants> & { asChild?: boolean }>(
  ({ asChild, variant, className, ...props }, ref) => {
    const Component = asChild ? Slot : 'button'
    return <Component className={variants({ variant, className })} ref={ref} {...props} />
  },
)

export default Button
