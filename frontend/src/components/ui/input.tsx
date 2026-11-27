import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-lg border border-[#E7EAE6] bg-white px-3 py-2 text-sm text-[#19231D] placeholder:text-[#737D76] transition-colors focus-visible:border-[#234B38] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B38]/20 disabled:cursor-not-allowed disabled:bg-[#EEF1ED] disabled:opacity-60',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';
