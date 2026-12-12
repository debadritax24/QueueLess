import Link from 'next/link';
import { BrandLogo } from '@/components/shared/brand-logo';

const FOOTER_COLUMNS = {
  product: [
    { label: 'Explore', href: '/explore' },
    { label: 'Personal', href: '/dashboard/appointments' },
    { label: 'Business', href: '/provider' },
    { label: 'Pricing', href: '/#pricing' },
  ],
  company: [
    { label: 'About us', href: '/about' },
    { label: 'Security', href: '/#security' },
    { label: 'Blog', href: '/#blog' },
    { label: 'Contact', href: '/contact' },
  ],
  resources: [
    { label: 'Help Center', href: '/contact' },
    { label: 'Availability API', href: '/#features' },
    { label: 'FAQ', href: '/#faq' },
    { label: 'Admin Console', href: '/admin' },
  ],
} as const;

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-border footer-aurora-bg text-foreground snap-end">
      <div className="mx-auto max-w-6xl px-4 pt-16 pb-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <BrandLogo />
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              &copy; {new Date().getFullYear()} QueueLess India. Modern scheduling for individuals and
              local businesses.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div className="space-y-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Product
              </h3>
              <ul className="space-y-2.5 text-xs">
                {FOOTER_COLUMNS.product.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-foreground/85 hover:text-foreground transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Company
              </h3>
              <ul className="space-y-2.5 text-xs">
                {FOOTER_COLUMNS.company.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-foreground/85 hover:text-foreground transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Resources
              </h3>
              <ul className="space-y-2.5 text-xs">
                {FOOTER_COLUMNS.resources.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-foreground/85 hover:text-foreground transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border/70 pt-6 text-xs text-muted-foreground">
          <Link href="/contact" className="hover:text-foreground transition-colors">
            Contact us
          </Link>

          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">
              Terms of Service
            </Link>
            <Link href="/about" className="hover:text-foreground transition-colors">
              Trust &amp; Architecture
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
