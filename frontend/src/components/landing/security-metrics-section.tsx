'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, CalendarClock, FileCheck2, LineChart, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

const SECURITY_CARDS = [
  { label: 'Atomic Slot Locks', icon: Building2 },
  { label: 'Verified Providers', icon: FileCheck2 },
  { label: 'Instant Rescheduling', icon: CalendarClock },
  { label: 'Live IST Analytics', icon: LineChart },
] as const;

interface AnimatedMetricProps {
  target: number;
  suffix?: string;
  decimals?: number;
  label: string;
}

function AnimatedMetric({ target, suffix = '', decimals = 0, label }: AnimatedMetricProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [value, setValue] = useState(target);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || hasAnimated.current) return;
        hasAnimated.current = true;

        const duration = 900;
        const start = performance.now();
        const startVal = target * 0.65;
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          setValue(startVal + (target - startVal) * eased);
          if (progress < 1) {
            rafId = requestAnimationFrame(tick);
          } else {
            setValue(target);
          }
        };
        setValue(startVal);
        rafId = requestAnimationFrame(tick);
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [target]);

  const formatted =
    decimals > 0
      ? value.toFixed(decimals)
      : Math.round(value).toLocaleString('en-IN');

  return (
    <div ref={ref} className="space-y-1.5 text-center sm:text-left">
      <div
        aria-label={`${target.toLocaleString('en-IN')}${suffix}`}
        className="font-serif text-4xl sm:text-[2.85rem] font-normal tracking-[-0.025em] text-foreground tabular-nums"
      >
        <span aria-hidden="true">
          {formatted}
          {suffix}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

export function SecurityMetricsSection() {
  return (
    <section
      id="security"
      className="border-y border-border bg-surface-warm min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 snap-start"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Upper Two-Column Section (00:04) */}
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-foreground" />
              <span>Why QueueLess?</span>
            </div>

            <h2 className="type-section-heading max-w-md">
              Modern scheduling with reliability at the core
            </h2>

            <p className="text-sm leading-relaxed text-muted-foreground max-w-md">
              From instant customer bookings to multi-shift provider calendars, every layer is
              designed to give you complete control over your day.
            </p>

            <div className="pt-2">
              <Button size="default" variant="default" asChild>
                <Link href="/explore">
                  Book an appointment <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="grid grid-cols-2 gap-4 sm:gap-5 max-w-lg lg:ml-auto">
              {SECURITY_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card px-5 py-9 text-center shadow-calm transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-subtle text-foreground">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-foreground">
                      {card.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Lower Animated Metrics Row (00:04 - 00:05) */}
        <div className="grid grid-cols-2 gap-8 border-t border-border/70 pt-10 sm:grid-cols-4">
          <AnimatedMetric target={3100} suffix="+" label="Slots coordinated cleanly" />
          <AnimatedMetric target={99.9} decimals={1} suffix="%" label="Conflict-free uptime" />
          <AnimatedMetric target={28} suffix="+" label="Indian cities supported" />
          <AnimatedMetric target={300} suffix="+" label="Verified studios & clinics" />
        </div>
      </div>
    </section>
  );
}
