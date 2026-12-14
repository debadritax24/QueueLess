'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Clock,
  Flower2,
  Leaf,
  Plus,
  Scissors,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';

/**
 * Sample category wordmarks representing QueueLess clinic, wellness, and studio workflows.
 * Swap entries with verified production customer wordmarks or slugs when ready.
 */
const SHOWCASE_BRANDS = [
  { name: 'ApolloClinic', icon: 'medical', href: '/explore?category=clinic' },
  { name: 'SkinScape', icon: 'lotus', href: '/explore?category=salon' },
  { name: 'DentalCare', icon: 'dental', href: '/explore?category=clinic' },
  { name: 'StyleHub', icon: 'style', href: '/explore?category=salon' },
  { name: 'WellnessCo', icon: 'wellness', href: '/explore?category=fitness' },
] as const;

function BrandWordmarkIcon({ kind }: { kind: (typeof SHOWCASE_BRANDS)[number]['icon'] }) {
  switch (kind) {
    case 'medical':
      return (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#7E4A59]/15 dark:bg-muted text-[#7E4A59] dark:text-muted-foreground">
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        </span>
      );
    case 'lotus':
      return <Flower2 className="h-4 w-4 text-[#7E4A59]/80 dark:text-muted-foreground" aria-hidden="true" />;
    case 'dental':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4 text-[#7E4A59]/80 dark:text-muted-foreground"
        >
          <path
            d="M7 4C4.8 4 3.5 5.8 3.5 8.2C3.5 11.4 5.2 14.5 6.4 18.4C6.8 19.8 8.4 20 9 18.6L10.3 15.2C10.9 13.7 13.1 13.7 13.7 15.2L15 18.6C15.6 20 17.2 19.8 17.6 18.4C18.8 14.5 20.5 11.4 20.5 8.2C20.5 5.8 19.2 4 17 4C15.1 4 13.7 5 12 5C10.3 5 8.9 4 7 4Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'style':
      return <Scissors className="h-4 w-4 text-[#7E4A59]/80 dark:text-muted-foreground" aria-hidden="true" />;
    case 'wellness':
      return <Leaf className="h-4 w-4 text-[#7E4A59]/80 dark:text-muted-foreground" aria-hidden="true" />;
  }
}

const MINI_SLOTS = ['10:30 AM', '11:00 AM', '11:30 AM'] as const;

export function FeatureTrioSection() {
  const reduceMotion = useReducedMotion();
  const [activeSlot, setActiveSlot] = useState<string>('10:30 AM');

  const cardMotion = reduceMotion
    ? {}
    : {
        whileHover: { y: -4 },
        transition: { duration: 0.22, ease: 'easeOut' as const },
      };

  return (
    <section
      id="features"
      className="bg-[#FFF9F0] dark:bg-background py-10 sm:py-14 lg:py-16 snap-start"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Trust Strip (Section 5) */}
        <div className="space-y-5 text-center">
          <div className="flex items-center gap-4">
            <div className="h-px flex-1 bg-border/80" />
            <p className="font-serif italic text-sm sm:text-base text-[#7E4A59] dark:text-muted-foreground">
              Trusted by leading businesses
            </p>
            <div className="h-px flex-1 bg-border/80" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:gap-x-12">
            {SHOWCASE_BRANDS.map((brand) => (
              <Link
                key={brand.name}
                href={brand.href}
                className="inline-flex items-center gap-2 rounded-md px-1.5 py-1 text-sm font-semibold tracking-tight text-[#7E4A59]/85 dark:text-muted-foreground transition-colors hover:text-[#380E1C] dark:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <BrandWordmarkIcon kind={brand.icon} />
                <span>{brand.name}</span>
              </Link>
            ))}
          </div>
          <p className="font-mono text-[11px] text-muted-foreground/75">
            Sample workflow partners across clinic, wellness, and studio categories
          </p>
        </div>

        {/* Three-Card Feature Showcase (Section 6) */}
        <div className="grid gap-6 md:grid-cols-3 items-stretch">
          {/* Card 1: Instant Booking */}
          <motion.article
            {...cardMotion}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#F4CED5] dark:border-border bg-[#FFFDF9] dark:bg-card p-6 shadow-calm transition-shadow hover:shadow-elevated"
          >
            <div className="flex flex-col gap-5 sm:grid sm:grid-cols-12 sm:items-start sm:gap-3 md:flex md:flex-col md:gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-3">
              <div className="sm:col-span-7 lg:col-span-7 space-y-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE9EC] dark:bg-[#850E35]/30 text-[#850E35] dark:text-[#FFC4C4]"
                >
                  <Zap className="h-4 w-4" />
                </span>
                <h2 className="font-serif text-[1.55rem] font-normal leading-[1.12] tracking-[-0.02em] text-[#380E1C] dark:text-foreground">
                  Instant
                  <span className="block">Booking</span>
                </h2>
                <p className="text-xs sm:text-[13px] leading-relaxed text-[#7E4A59] dark:text-muted-foreground">
                  Reserve verified appointments across 28+ Indian cities in live IST. Your slot locks in seconds.
                </p>
              </div>

              {/* Mini Slot Selector Illustration */}
              <div className="relative w-full max-w-[140px] self-end pt-2 sm:col-span-5 sm:max-w-none lg:col-span-5 lg:pt-3">
                <div
                  aria-hidden="true"
                  className="absolute -right-4 top-1 h-32 w-28 rounded-[52%_48%_60%_40%/46%_56%_44%_54%] bg-[#FFC4C4]/40 dark:bg-[#850E35]/20"
                />
                <div className="relative rounded-2xl border border-[#F4CED5] dark:border-border bg-white dark:bg-surface-subtle p-2.5 shadow-sm space-y-1.5">
                  <div className="mx-auto mb-1 h-1 w-6 rounded-full bg-[#F4CED5] dark:bg-border" />
                  {MINI_SLOTS.map((slot) => {
                    const selected = activeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setActiveSlot(slot)}
                        className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 font-mono text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          selected
                            ? 'bg-[#850E35] text-white dark:bg-[#EE6983] dark:text-[#16090E]'
                            : 'bg-[#FFF5E4]/80 dark:bg-card text-[#380E1C] dark:text-foreground hover:bg-[#FFE8E8] dark:hover:bg-secondary'
                        }`}
                      >
                        <span>{slot}</span>
                        {selected && <Check className="h-2.5 w-2.5 shrink-0" strokeWidth={2.75} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-5">
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-[#850E35] dark:text-[#EE6983] transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Learn more</span>
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </motion.article>

          {/* Card 2: Smart Queue Management */}
          <motion.article
            {...cardMotion}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#F4CED5] dark:border-border bg-[#FFFDF9] dark:bg-card p-6 shadow-calm transition-shadow hover:shadow-elevated"
          >
            <div className="flex flex-col gap-5 sm:grid sm:grid-cols-12 sm:items-start sm:gap-3 md:flex md:flex-col md:gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-3">
              <div className="sm:col-span-7 lg:col-span-7 space-y-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE9EC] dark:bg-[#850E35]/30 text-[#850E35] dark:text-[#FFC4C4]"
                >
                  <Users className="h-4 w-4" />
                </span>
                <h2 className="font-serif text-[1.55rem] font-normal leading-[1.12] tracking-[-0.02em] text-[#380E1C] dark:text-foreground">
                  Smart Queue
                  <span className="block">Management</span>
                </h2>
                <p className="text-xs sm:text-[13px] leading-relaxed text-[#7E4A59] dark:text-muted-foreground">
                  Automated cleanup buffers and holiday overrides keep your calendar full and your day on track.
                </p>
              </div>

              {/* Queue + Clock Illustration */}
              <div className="relative flex w-full flex-col items-end pt-2 sm:col-span-5 lg:col-span-5" aria-hidden="true">
                <div className="absolute -right-3 top-5 h-32 w-28 rounded-[48%_52%_44%_56%/54%_46%_54%_46%] bg-[#FFC4C4]/45 dark:bg-[#850E35]/20" />
                <div className="relative z-10 mb-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D497A4] dark:border-border bg-white dark:bg-surface-subtle text-[#850E35] dark:text-[#FFC4C4] shadow-sm">
                  <Clock className="h-4 w-4" />
                </div>
                <svg viewBox="0 0 118 82" fill="none" className="relative z-10 w-full max-w-[116px]">
                  {/* Back person (softest blush) */}
                  <circle cx="20" cy="36" r="7.5" fill="#F2B8C2" fillOpacity="0.65" />
                  <path d="M8 66C8 56 13.4 49 20 49C26.6 49 32 56 32 66H8Z" fill="#F2B8C2" fillOpacity="0.65" />
                  {/* Mid person */}
                  <circle cx="46" cy="32" r="9" fill="#E39AA8" fillOpacity="0.82" />
                  <path d="M31 68C31 56.5 37.7 48 46 48C54.3 48 61 56.5 61 68H31Z" fill="#E39AA8" fillOpacity="0.82" />
                  {/* Front-next person */}
                  <circle cx="72" cy="27" r="10" fill="#CE6D82" />
                  <path d="M56 70C56 56.5 63.2 46 72 46C80.8 46 88 56.5 88 70H56Z" fill="#CE6D82" />
                  {/* Lead person (burgundy wine) */}
                  <circle cx="99" cy="22" r="11" fill="#850E35" />
                  <path d="M82 72C82 56.5 89.6 44 99 44C108.4 44 116 56.5 116 72H82Z" fill="#850E35" />
                </svg>
              </div>
            </div>

            <div className="pt-5">
              <Link
                href="/register?role=provider"
                className="inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-[#850E35] dark:text-[#EE6983] transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Learn more</span>
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </motion.article>

          {/* Card 3: Schedule with Precision */}
          <motion.article
            {...cardMotion}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#F4CED5] dark:border-border bg-[#FFFDF9] dark:bg-card p-6 shadow-calm transition-shadow hover:shadow-elevated"
          >
            <div className="flex flex-col gap-5 sm:grid sm:grid-cols-12 sm:items-start sm:gap-3 md:flex md:flex-col md:gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-3">
              <div className="sm:col-span-7 lg:col-span-7 space-y-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE9EC] dark:bg-[#850E35]/30 text-[#850E35] dark:text-[#FFC4C4]"
                >
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <h2 className="font-serif text-[1.55rem] font-normal leading-[1.12] tracking-[-0.02em] text-[#380E1C] dark:text-foreground">
                  Schedule
                  <span className="block">with Precision</span>
                </h2>
                <p className="text-xs sm:text-[13px] leading-relaxed text-[#7E4A59] dark:text-muted-foreground">
                  Every booking is protected by conflict-aware scheduling and a clear appointment history.
                </p>
              </div>

              {/* Mini Calendar + Verified Clock Illustration */}
              <div className="relative flex w-full justify-end pt-4 sm:col-span-5 lg:col-span-5" aria-hidden="true">
                <div className="absolute -right-3 top-2 h-32 w-28 rounded-[56%_44%_50%_50%/44%_56%_44%_56%] bg-[#FFC4C4]/45 dark:bg-[#850E35]/20" />
                <div className="relative z-10 w-24 -rotate-3 rounded-xl border border-[#F4CED5] dark:border-border bg-white dark:bg-surface-subtle shadow-sm overflow-hidden">
                  <div className="flex justify-around bg-[#850E35] dark:bg-[#EE6983] px-2 py-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-white/85 dark:bg-[#16090E]/85" />
                    <span className="h-1.5 w-1.5 rounded-full bg-white/85 dark:bg-[#16090E]/85" />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 p-2.5">
                    {Array.from({ length: 9 }).map((_, idx) =>
                      idx === 4 ? (
                        <span
                          key={idx}
                          className="flex h-4 w-4 items-center justify-center rounded bg-[#FFE2E6] dark:bg-[#850E35]/40 text-[#850E35] dark:text-[#FFC4C4]"
                        >
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                      ) : (
                        <span
                          key={idx}
                          className="h-4 w-4 rounded bg-[#FFF5E4] dark:bg-card"
                        />
                      )
                    )}
                  </div>
                </div>
                <span className="absolute -bottom-2 right-0 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#850E35] dark:bg-[#EE6983] text-white dark:text-[#16090E] shadow-md">
                  <Clock className="h-4 w-4" />
                </span>
              </div>
            </div>

            <div className="pt-5">
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-[#850E35] dark:text-[#EE6983] transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Learn more</span>
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </motion.article>
        </div>

        {/* Subtle editorial section divider wordmark matching reference bottom band */}
        <div className="flex items-center gap-4 pt-2" aria-hidden="true">
          <div className="h-px flex-1 bg-border/70" />
          <span className="font-serif text-base tracking-[0.06em] text-[#7E4A59]/75 dark:text-muted-foreground/75">
            QueueLess
          </span>
          <div className="h-px flex-1 bg-border/70" />
        </div>
      </div>
    </section>
  );
}
