'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandLogo } from '@/components/shared/brand-logo';

const FOOTER_COLUMNS = {
  product: [
    { label: 'How it works', href: '/#how-it-works' },
    { label: 'Explore services', href: '/explore' },
    { label: 'Featured providers', href: '/#featured-providers' },
    { label: 'For businesses', href: '/#for-businesses' },
  ],
  company: [
    { label: 'About', href: '/about' },
    { label: 'Provider studio', href: '/provider' },
    { label: 'My appointments', href: '/dashboard/appointments' },
    { label: 'Contact', href: '/contact' },
  ],
  legal: [
    { label: 'Privacy', href: '/privacy' },
    { label: 'Terms', href: '/terms' },
  ],
} as const;

const INTERNAL_DASHBOARD_PREFIXES = ['/admin', '/provider/', '/dashboard'];

export function Footer() {
  const pathname = usePathname();
  const isInternalDashboard =
    pathname === '/provider' ||
    INTERNAL_DASHBOARD_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  return (
    <footer className="bg-white text-[#19231D]">
      {!isInternalDashboard && (
        <div className="relative overflow-hidden bg-gradient-to-b from-[#F7F8F6] via-[#F2E5D7] to-[#E3ECE5] pt-20 pb-36 sm:pt-28 sm:pb-44">
          {/* Soft atmospheric glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-10 mx-auto h-64 max-w-4xl rounded-full bg-[#F7DEC8]/55 blur-3xl"
          />

          {/* Centered editorial CTA */}
          <div className="relative z-10 mx-auto max-w-2xl px-4 text-center space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-medium tracking-[-0.02em] leading-[1.14] text-[#19231D]">
              Bring clarity, structure, and
              <br className="hidden sm:inline" /> calm to your schedule
            </h2>

            <div>
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-full bg-[#19231D] px-6 py-2.5 text-xs sm:text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#234B38] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B38] focus-visible:ring-offset-2"
              >
                Start your schedule
              </Link>
            </div>
          </div>

          {/* Seamless rolling horizon waves melting into white footer */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 200"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full sm:h-36"
          >
            <path
              d="M0,128 C280,55 540,40 820,105 C1070,162 1270,128 1440,78 L1440,200 L0,200 Z"
              fill="#FFFFFF"
              fillOpacity="0.45"
            />
            <path
              d="M0,92 C240,145 540,165 890,108 C1140,68 1310,96 1440,132 L1440,200 L0,200 Z"
              fill="#FFFFFF"
              fillOpacity="0.72"
            />
            <path
              d="M0,152 C320,106 640,135 960,158 C1190,174 1340,155 1440,142 L1440,200 L0,200 Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      )}

      <div
        className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${
          isInternalDashboard ? 'border-t border-[#E7EAE6] py-10' : 'pt-4 pb-12 sm:pt-6 sm:pb-16'
        }`}
      >
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-start">
          <div className="max-w-xs space-y-3">
            <BrandLogo />
            <p className="text-xs leading-relaxed text-[#737D76]">
              Less waiting. Better scheduling. Manage services, availability, and appointments from
              one calm platform.
            </p>
            <p className="pt-1 text-[11px] text-[#737D76]/80">
              &copy; {new Date().getFullYear()} QueueLess. All rights reserved.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 sm:gap-16 lg:gap-20">
            <div className="space-y-3">
              <h3 className="text-xs font-medium text-[#737D76]">Product</h3>
              <ul className="space-y-2 text-xs font-medium">
                {FOOTER_COLUMNS.product.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-[#19231D] hover:text-[#234B38] transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-medium text-[#737D76]">Company</h3>
              <ul className="space-y-2 text-xs font-medium">
                {FOOTER_COLUMNS.company.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-[#19231D] hover:text-[#234B38] transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-medium text-[#737D76]">Legal</h3>
              <ul className="space-y-2 text-xs font-medium">
                {FOOTER_COLUMNS.legal.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-[#19231D] hover:text-[#234B38] transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
