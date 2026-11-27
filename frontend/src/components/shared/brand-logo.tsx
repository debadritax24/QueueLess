import Link from 'next/link';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  href?: string;
  className?: string;
  inverted?: boolean;
}

export function BrandLogo({ href = '/', className, inverted = false }: BrandLogoProps) {
  const content = (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="8"
          fill={inverted ? '#DDE8DF' : '#234B38'}
        />
        <rect
          x="7"
          y="8.5"
          width="14"
          height="2.4"
          rx="1.2"
          fill={inverted ? '#234B38' : '#FFFFFF'}
        />
        <rect
          x="7"
          y="13"
          width="9.5"
          height="2.4"
          rx="1.2"
          fill={inverted ? '#234B38' : '#DDE8DF'}
        />
        <rect
          x="7"
          y="17.5"
          width="6"
          height="2.4"
          rx="1.2"
          fill={inverted ? '#234B38' : '#DDE8DF'}
          fillOpacity={inverted ? 0.75 : 0.65}
        />
        <circle
          cx="19.5"
          cy="18.7"
          r="2"
          fill={inverted ? '#193B2A' : '#FFFFFF'}
        />
      </svg>
      <span
        className={cn(
          'font-display text-xl font-semibold tracking-[-0.02em]',
          inverted ? 'text-white' : 'text-[#19231D]'
        )}
      >
        QueueLess
      </span>
    </span>
  );

  return (
    <Link
      href={href}
      className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B38]"
    >
      {content}
    </Link>
  );
}
