'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Bell, Eye, Sparkles } from 'lucide-react';

export function SmartInsightsSection() {
  return (
    <section
      id="insights"
      className="bg-background min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 border-t border-border/60 snap-start"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left Copy Column (00:03) */}
          <div className="lg:col-span-6 space-y-6">
            <h2 className="type-section-heading max-w-md">
              Make smarter scheduling decisions
            </h2>

            <p className="max-w-md text-sm sm:text-[15px] leading-relaxed text-muted-foreground">
              Live slot intelligence is woven throughout your entire QueueLess experience. Access
              real-time capacity insights and conflict-free confirmations.
            </p>

            <ul className="space-y-3.5 pt-2 text-sm text-foreground/85">
              <li className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-subtle text-muted-foreground">
                  <Eye className="h-3.5 w-3.5" />
                </span>
                <span>See exact open slots across every shift and buffer window.</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-subtle text-muted-foreground">
                  <Bell className="h-3.5 w-3.5" />
                </span>
                <span>Get instant status notifications from pending to confirmed.</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-subtle text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span>Search verified clinics, salons, and tutors by city or price.</span>
              </li>
            </ul>

            <div className="pt-2">
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-foreground hover:text-[#850E35] dark:hover:text-[#EE6983] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Explore live slots <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Right Smartphone Mockup Card (00:03) */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-border bg-surface-warm pt-10 px-6 sm:px-12 overflow-hidden">
              <div className="mx-auto max-w-[300px] rounded-t-[38px] border-[7px] border-[#380E1C] dark:border-[#462531] border-b-0 bg-card px-5 pt-5 pb-7 shadow-elevated">
                {/* Speaker pill */}
                <div className="mx-auto mb-5 h-1 w-12 rounded-full bg-border" />

                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-muted-foreground">Monthly Bookings</p>
                  <p className="text-2xl font-semibold tracking-tight text-foreground">
                    142 Slots
                  </p>
                  <p className="text-[11px] font-medium text-[#850E35] dark:text-[#EE6983]">
                    +18.4% this month
                  </p>
                </div>

                {/* Rose-wine upward line chart matching palette */}
                <div className="my-4 h-24 w-full">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 240 90"
                    className="h-full w-full overflow-visible"
                    fill="none"
                  >
                    <defs>
                      <linearGradient id="qlChartFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#EE6983" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#FFC4C4" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M4 72 C 35 70, 52 58, 78 54 C 108 50, 125 60, 154 44 C 180 30, 206 18, 236 10 L 236 86 L 4 86 Z"
                      fill="url(#qlChartFill)"
                    />
                    <path
                      d="M4 72 C 35 70, 52 58, 78 54 C 108 50, 125 60, 154 44 C 180 30, 206 18, 236 10"
                      stroke="#EE6983"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                {/* Two summary cards below chart */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-border bg-surface-subtle p-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#850E35]/15 text-[#850E35] dark:bg-[#EE6983]/20 dark:text-[#EE6983]">
                        <ArrowUpRight className="h-2.5 w-2.5" />
                      </span>
                      Confirmed
                    </div>
                    <p className="mt-1 text-xs font-semibold text-foreground">+128 slots</p>
                  </div>

                  <div className="rounded-xl border border-border bg-surface-subtle p-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FFC4C4]/60 text-[#850E35] dark:bg-[#850E35]/40 dark:text-[#FFC4C4]">
                        <ArrowDownRight className="h-2.5 w-2.5" />
                      </span>
                      Reopened
                    </div>
                    <p className="mt-1 text-xs font-semibold text-foreground">14 slots</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
