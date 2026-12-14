import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:opacity-90 shadow-sm',
        mint: 'bg-[#EE6983] text-[#16090E] font-semibold hover:bg-[#E55470] shadow-sm',
        destructive: 'bg-rose-600 text-white hover:bg-rose-700',
        outline:
          'border border-border bg-card text-foreground hover:bg-secondary hover:border-input',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border',
        sage: 'border border-[#FFC4C4] bg-[#FFF5E4] text-[#850E35] hover:bg-[#FFC4C4]/45 dark:border-[#850E35]/70 dark:bg-[#850E35]/25 dark:text-[#FFC4C4] dark:hover:bg-[#850E35]/40',
        ghost: 'text-muted-foreground hover:bg-secondary hover:text-foreground',
        link: 'text-[#850E35] dark:text-[#EE6983] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-8 px-3.5 text-xs',
        lg: 'h-11 px-6 text-sm',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
