'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, Clock, LayoutDashboard, ListChecks, Settings } from 'lucide-react';

const LINKS = [
  { href: '/provider', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/provider/appointments', label: 'Appointments', icon: CalendarDays },
  { href: '/provider/services', label: 'Services', icon: ListChecks },
  { href: '/provider/availability', label: 'Availability', icon: Clock },
  { href: '/provider/settings', label: 'Business Settings', icon: Settings },
];

export function ProviderNav() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap gap-2 border-b border-border pb-4">
      {LINKS.map((item) => {
        const Icon = item.icon;
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              active
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'border border-border bg-card text-muted-foreground hover:text-foreground hover:border-input'
            }`}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
