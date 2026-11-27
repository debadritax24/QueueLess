import Link from 'next/link';
import { Globe, Mail, Share2 } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { FOOTER_SECTIONS } from '@/lib/constants';

export function Footer() {
  return (
    <footer className="border-t border-[#E7EAE6] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-4">
            <BrandLogo />
            <p className="max-w-xs text-sm leading-relaxed text-[#737D76]">
              Less waiting. Better scheduling. Unified digital appointment discovery and conflict-free
              booking for local service businesses.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <Link
                href="/about"
                aria-label="QueueLess Website"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7EAE6] text-[#737D76] hover:bg-[#EEF1ED] hover:text-[#19231D] transition-colors"
              >
                <Globe className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                aria-label="Contact QueueLess"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7EAE6] text-[#737D76] hover:bg-[#EEF1ED] hover:text-[#19231D] transition-colors"
              >
                <Mail className="h-4 w-4" />
              </Link>
              <Link
                href="/explore"
                aria-label="Share QueueLess"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7EAE6] text-[#737D76] hover:bg-[#EEF1ED] hover:text-[#19231D] transition-colors"
              >
                <Share2 className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#19231D]">
              Product
            </h3>
            <ul className="space-y-2.5 text-sm">
              {FOOTER_SECTIONS.product.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="text-[#737D76] hover:text-[#234B38] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#19231D]">
              Customers
            </h3>
            <ul className="space-y-2.5 text-sm">
              {FOOTER_SECTIONS.customers.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="text-[#737D76] hover:text-[#234B38] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#19231D]">
              Businesses
            </h3>
            <ul className="space-y-2.5 text-sm">
              {FOOTER_SECTIONS.businesses.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="text-[#737D76] hover:text-[#234B38] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#19231D]">
              Company
            </h3>
            <ul className="space-y-2.5 text-sm">
              {FOOTER_SECTIONS.company.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="text-[#737D76] hover:text-[#234B38] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E7EAE6] pt-6 text-xs text-[#737D76]">
          <p>&copy; {new Date().getFullYear()} QueueLess. All rights reserved.</p>
          <p>Built with Next.js, Express.js &amp; Supabase PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
}
