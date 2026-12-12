import Link from 'next/link';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  href?: string;
  className?: string;
  size?: 'sm' | 'md';
  inverted?: boolean;
}

export function BrandLogo({
  href = '/',
  className,
  size = 'md',
  inverted = false,
}: BrandLogoProps) {
  const boxSize = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';

  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center gap-2.5 rounded-lg select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      <span
        className={cn(
          'flex items-center justify-center rounded-full transition-colors',
          boxSize,
          inverted
            ? 'bg-[#FFF5E4] text-[#850E35]'
            : 'bg-primary text-primary-foreground'
        )}
        aria-hidden="true"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.5" />
          <path d="M15.5 15.5L19.5 19.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      </span>
      <span
        className={cn(
          'font-sans text-[17px] font-semibold tracking-[-0.025em] transition-colors',
          inverted ? 'text-white' : 'text-foreground'
        )}
      >
        QueueLess
      </span>
    </Link>
  );
}
