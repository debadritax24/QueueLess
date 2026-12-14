'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CircleDot, Globe, Layers, LayoutGrid, Star, Zap } from 'lucide-react';

const PARTNER_LOGOS = [
  { name: 'Indiranagar Dental', slug: 'indiranagar-dental-studio', icon: 'grid' },
  { name: 'Bandra Botanics', slug: 'bandra-botanics-salon', icon: 'globe' },
  { name: 'Sankalp Studio', slug: 'sankalp-math-cs-studio', icon: 'zap' },
  { name: 'Deccan Care', slug: 'deccan-tech-appliance', icon: 'dot' },
  { name: 'Koregaon Lab', slug: 'koregaon-mobility-pilates', icon: 'layers' },
] as const;

function PartnerIcon({ kind }: { kind: (typeof PARTNER_LOGOS)[number]['icon'] }) {
  switch (kind) {
    case 'grid':
      return <LayoutGrid className="h-4 w-4" />;
    case 'globe':
      return <Globe className="h-4 w-4" />;
    case 'zap':
      return <Zap className="h-4 w-4" />;
    case 'dot':
      return <CircleDot className="h-4 w-4" />;
    case 'layers':
      return <Layers className="h-4 w-4" />;
  }
}

export function FeatureTrioSection() {
  return (
    <section
      id="features"
      className="bg-background min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 snap-start"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Trusted Companies Strip (00:01) */}
        <div className="pb-10 sm:pb-12 text-center space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-1" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className="h-3.5 w-3.5 fill-[#EE6983] text-[#EE6983] dark:fill-[#EE6983] dark:text-[#EE6983]"
                />
              ))}
            </div>
            <p className="font-serif italic text-xs sm:text-sm text-muted-foreground">
              Trusted by over 300+ clinics, salons &amp; studios
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:gap-x-12 pt-1">
            {PARTNER_LOGOS.map((partner) => (
              <Link
                key={partner.slug}
                href={`/providers/${partner.slug}`}
                className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-muted-foreground/80 transition-colors hover:text-foreground"
              >
                <PartnerIcon kind={partner.icon} />
                <span>{partner.name}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Section Heading (00:02) */}
        <div className="mx-auto max-w-2xl text-center mb-8 sm:mb-10">
          <h2 className="type-section-heading sm:text-[2.75rem]">
            The new standard
            <span className="block italic">for modern scheduling</span>
          </h2>
        </div>

        {/* Three Feature Cards (00:02) */}
        <div className="grid gap-6 md:grid-cols-3">
          {/* Card 1: Comparison Table */}
          <div className="flex flex-col space-y-4">
            <div className="rounded-2xl border border-border bg-surface-subtle p-4 min-h-[196px] flex flex-col justify-center">
              <div className="grid grid-cols-12 pb-2.5 px-3 text-[11px] font-medium text-muted-foreground">
                <span className="col-span-5" />
                <span className="col-span-4 text-center">Speed</span>
                <span className="col-span-3 text-right">Fees</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-12 items-center rounded-xl border border-border bg-card px-3 py-2.5 shadow-sm">
                  <span className="col-span-5 inline-flex items-center gap-2 font-semibold text-foreground">
                    <span className="h-2 w-2 rounded-full bg-[#850E35] dark:bg-[#EE6983]" />
                    QueueLess
                  </span>
                  <span className="col-span-4 text-center font-medium text-foreground">Instant</span>
                  <span className="col-span-3 text-right font-semibold text-[#850E35] dark:text-[#FFC4C4]">
                    ₹0
                  </span>
                </div>

                <div className="grid grid-cols-12 items-center px-3 py-2 text-muted-foreground">
                  <span className="col-span-5">Phone Call</span>
                  <span className="col-span-4 text-center">1–3 days</span>
                  <span className="col-span-3 text-right">Hold time</span>
                </div>

                <div className="grid grid-cols-12 items-center px-3 py-2 text-muted-foreground">
                  <span className="col-span-5">Walk-in</span>
                  <span className="col-span-4 text-center">45–90m</span>
                  <span className="col-span-3 text-right">Queue risk</span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Book any slot. Instantly.
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Reserve verified appointments across 28+ Indian cities in live IST. No phone tag, no
                waiting rooms—your slot locks in seconds.
              </p>
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 rounded-md pt-1 text-xs font-semibold text-foreground hover:text-[#850E35] dark:hover:text-[#EE6983] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Explore open slots <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Utilization / Savings Bar Chart */}
          <div className="flex flex-col space-y-4">
            <div className="rounded-2xl border border-border bg-surface-subtle p-4 min-h-[196px] flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">On-Time Utilization</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight text-[#850E35] dark:text-[#EE6983]">
                  99.4%
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-end gap-2.5 h-20 pt-2">
                  <div className="flex-1 rounded-t-md bg-gradient-to-t from-[#850E35] to-[#EE6983] h-full" />
                  <div className="flex-1 rounded-t-md bg-border h-5" />
                  <div className="flex-1 rounded-t-md bg-border h-6" />
                  <div className="flex-1 rounded-t-md bg-border h-4" />
                  <div className="flex-1 rounded-t-md bg-border h-7" />
                </div>
                <p className="text-right text-[11px] text-muted-foreground">
                  vs manual register 64.0%
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Eliminate wasted chair time.
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Automated cleanup buffers and holiday overrides keep your calendar full while
                cancelled slots reopen immediately.
              </p>
              <Link
                href="/register?role=provider"
                className="inline-flex items-center gap-1.5 rounded-md pt-1 text-xs font-semibold text-foreground hover:text-[#850E35] dark:hover:text-[#EE6983] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                List your business <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 3: Developer / Slot Engine Code Snippet */}
          <div className="flex flex-col space-y-4">
            <div className="rounded-2xl border border-border bg-surface-subtle p-4 min-h-[196px] flex items-center">
              <pre className="w-full overflow-x-auto font-mono text-[11px] leading-5 text-muted-foreground">
                <code>
                  <span className="text-foreground/50">--- slot_engine {'{'}</span>
                  {'\n'}
                  {'  '}
                  <span className="text-[#850E35] dark:text-[#EE6983]">&apos;weekly-working-hours&apos;</span>
                  {'\n'}
                  {'  '}
                  <span className="text-foreground/80">&apos;holiday-overrides&apos;</span>
                  {'\n'}
                  {'  '}
                  <span className="text-foreground/80">&apos;cleanup-buffer-mins&apos;</span>
                  {'\n'}
                  {'  '}
                  <span className="text-[#850E35] dark:text-[#EE6983]">&apos;btree-gist-exclusion&apos;</span>
                  {'\n'}
                  {'  '}
                  <span className="text-foreground/80">&apos;ist-timezone-sync&apos;</span>
                  {'\n'}
                  {'  '}
                  <span className="text-foreground/80">&apos;status-audit-trail&apos;</span>
                  {'\n'}
                  <span className="text-foreground/50">{'}'}</span>
                </code>
              </pre>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Built with conflict-free precision.
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Every booking executes inside an atomic PostgreSQL transaction with exclusion locks
                and full status history.
              </p>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 rounded-md pt-1 text-xs font-semibold text-foreground hover:text-[#850E35] dark:hover:text-[#EE6983] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Read how QueueLess works <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
