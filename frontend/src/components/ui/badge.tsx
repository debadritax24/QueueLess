import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeStyles = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-[#234B38] text-white',
        secondary: 'border-transparent bg-[#EEF1ED] text-[#19231D]',
        sage: 'border-[#C8DACB] bg-[#DDE8DF] text-[#193B2A]',
        outline: 'border-[#E7EAE6] bg-white text-[#19231D]',
        success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        warning: 'border-amber-200 bg-amber-50 text-amber-900',
        danger: 'border-rose-200 bg-rose-50 text-rose-800',
        info: 'border-[#C8DACB] bg-[#DDE8DF]/75 text-[#193B2A]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeStyles> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeStyles({ variant }), className)} {...props} />;
}
