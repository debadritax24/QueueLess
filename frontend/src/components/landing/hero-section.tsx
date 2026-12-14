'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Sparkles, Star } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-provider';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function HeroSection() {
  const { openSignInModal, profile, loading } = useAuth();
  const reduceMotion = useReducedMotion();

  // Fixed deterministic initial state to guarantee zero SSR/client hydration mismatch
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(11); // December (0-indexed)
  const [selectedDay, setSelectedDay] = useState(12);

  const daysMatrix = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    const nextTotalDays = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDay((prev) => Math.min(prev, nextTotalDays));
  };

  const monthLabel = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
  const shortMonth = MONTH_NAMES[viewMonth].slice(0, 3);

  const fadeUp = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-gradient-to-b from-[#FFF9F0] via-[#FFF9F0] to-[#FFF5E4]/65 dark:from-[#16090E] dark:via-[#16090E] dark:to-[#1F0E15] pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-16 snap-start"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 space-y-6">
            <motion.div {...fadeUp(0)}>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C6CE] bg-[#FFEFEF] px-3.5 py-1.5 text-xs font-medium text-[#850E35] dark:border-[#850E35]/60 dark:bg-[#850E35]/20 dark:text-[#FFC4C4]">
                <Star
                  aria-hidden="true"
                  className="h-3.5 w-3.5 fill-[#850E35] text-[#850E35] dark:fill-[#EE6983] dark:text-[#EE6983]"
                />
                <span>Trusted by over 300+ clinics, salons &amp; studios</span>
              </div>
            </motion.div>

            <motion.h1
              {...fadeUp(0.06)}
              className="font-serif text-4xl font-normal tracking-[-0.028em] leading-[1.05] text-[#380E1C] dark:text-[#FFF5E4] sm:text-5xl lg:text-[4.1rem]"
            >
              The new standard
              <span className="block">
                for <em className="italic text-[#850E35] dark:text-[#EE6983]">modern scheduling.</em>
              </span>
            </motion.h1>

            <motion.p
              {...fadeUp(0.12)}
              className="max-w-lg text-base leading-relaxed text-[#7E4A59] dark:text-muted-foreground sm:text-[17px]"
            >
              Book appointments, manage queues and never wait again — with QueueLess.
            </motion.p>

            <motion.div {...fadeUp(0.18)} className="flex flex-wrap items-center gap-4 pt-1">
              <motion.button
                type="button"
                whileHover={reduceMotion ? undefined : { y: -1 }}
                whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                onClick={() => openSignInModal()}
                className="inline-flex items-center gap-2 rounded-full bg-[#850E35] px-6 py-3 text-sm font-semibold text-white shadow-calm transition-colors hover:bg-[#6E0B2C] dark:bg-[#EE6983] dark:text-[#16090E] dark:hover:bg-[#FF8098] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span>{!loading && profile ? 'Go to Dashboard' : 'Get Started Free'}</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </motion.button>

              <Link
                href="/explore"
                className="group inline-flex items-center gap-2.5 rounded-full px-3 py-2 text-sm font-medium text-[#380E1C] dark:text-foreground transition-colors hover:text-[#850E35] dark:hover:text-[#EE6983] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Explore Services</span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E6B8C1] dark:border-border bg-card transition-transform group-hover:translate-x-0.5 group-hover:border-[#850E35]/50 dark:group-hover:border-[#EE6983]/60"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </motion.div>
          </div>

          {/* Right Scheduling Illustration Column */}
          <motion.div
            {...fadeUp(0.14)}
            className="lg:col-span-6 relative flex items-center justify-center py-4 lg:justify-end"
          >
            <div className="relative w-full max-w-[390px] sm:max-w-[420px] pb-10 sm:pr-4">
              {/* Soft blush organic background shapes & fine rose-line accent rings */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-0">
                <div className="absolute -left-6 top-6 h-56 w-56 rounded-[46%_54%_62%_38%/48%_44%_56%_52%] bg-[#FFC4C4]/45 dark:bg-[#850E35]/20 blur-[1px]" />
                <div className="absolute -right-4 bottom-8 h-48 w-52 rounded-[58%_42%_45%_55%/52%_58%_42%_48%] bg-[#FFE2E2]/60 dark:bg-[#EE6983]/15" />

                <svg
                  viewBox="0 0 420 340"
                  fill="none"
                  className="absolute -inset-4 h-[108%] w-[108%] text-[#C78596]/45 dark:text-[#EE6983]/30"
                >
                  <ellipse
                    cx="118"
                    cy="185"
                    rx="108"
                    ry="72"
                    transform="rotate(-18 118 185)"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                  <ellipse
                    cx="315"
                    cy="145"
                    rx="94"
                    ry="62"
                    transform="rotate(20 315 145)"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                </svg>

                {/* Four-point editorial star accent */}
                <Sparkles
                  className="absolute right-1 top-2 h-5 w-5 text-[#850E35]/80 dark:text-[#EE6983]/80"
                  strokeWidth={1.6}
                />
              </div>

              {/* Floating Interactive Calendar Card */}
              <motion.div
                animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
                transition={
                  reduceMotion
                    ? undefined
                    : { duration: 6, repeat: Infinity, ease: 'easeInOut' }
                }
                className="relative z-10 rounded-2xl border border-[#F4CED5] dark:border-border bg-white/95 dark:bg-card p-5 sm:p-6 shadow-elevated lg:-rotate-1"
              >
                {/* Calendar Header */}
                <div className="mb-4 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    aria-label="Previous calendar month"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#7E4A59] dark:text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <span className="font-sans text-sm font-semibold tracking-tight text-[#380E1C] dark:text-foreground">
                    {monthLabel}
                  </span>

                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    aria-label="Next calendar month"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#7E4A59] dark:text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Weekday Headers */}
                <div className="mb-2 grid grid-cols-7 text-center">
                  {WEEKDAYS.map((day) => (
                    <span
                      key={day}
                      className="font-mono text-[11px] font-medium text-[#7E4A59]/85 dark:text-muted-foreground"
                    >
                      {day}
                    </span>
                  ))}
                </div>

                {/* Calendar Dates Grid */}
                <div className="grid grid-cols-7 gap-y-1.5 text-center text-xs">
                  {daysMatrix.map((day, idx) => {
                    if (day === null) {
                      return <span key={`empty-${idx}`} className="h-8" />;
                    }
                    const isSelected = day === selectedDay;
                    const isWeekend = idx % 7 === 0 || idx % 7 === 6;
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        aria-label={`Select ${shortMonth} ${day}, ${viewYear}`}
                        aria-pressed={isSelected}
                        className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          isSelected
                            ? 'bg-[#850E35] font-semibold text-white shadow-sm dark:bg-[#EE6983] dark:text-[#16090E]'
                            : isWeekend
                            ? 'text-[#7E4A59]/65 dark:text-muted-foreground/70 hover:bg-secondary/70'
                            : 'font-medium text-[#380E1C] dark:text-foreground hover:bg-[#FFEFEF] dark:hover:bg-secondary'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </motion.div>

              {/* Floating Appointment Confirmation Toast Card */}
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.25 }}
                className="relative z-20 -mt-5 ml-auto w-[86%] sm:w-[78%] rounded-2xl border border-[#F4CED5] dark:border-border bg-white dark:bg-card p-3.5 sm:px-4 sm:py-3.5 shadow-elevated"
              >
                {/* Decorative corner ticks */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2.5 -top-2.5 h-4 w-4 text-[#850E35]/65 dark:text-[#EE6983]/65"
                >
                  <svg viewBox="0 0 16 16" fill="none" className="h-full w-full">
                    <path d="M4 12L12 4M10 13L14 11M3 6L5 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </span>

                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D96B84] dark:bg-[#EE6983] text-white dark:text-[#16090E] shadow-sm"
                  >
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-[13px] font-semibold text-[#380E1C] dark:text-foreground">
                      Appointment Booked!
                    </p>
                    <p className="truncate text-[11px] sm:text-xs text-[#7E4A59] dark:text-muted-foreground">
                      See you on {shortMonth} {selectedDay}, 10:30 AM IST
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
