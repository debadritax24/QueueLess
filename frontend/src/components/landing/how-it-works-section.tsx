'use client';

import Link from 'next/link';
import { ArrowRight, CalendarRange, CheckCircle2, RotateCw, Search } from 'lucide-react';
import FlipCard from '@/components/react-bits/FlipCard';
import { WORKFLOW_STEPS } from '@/lib/constants';

const STEP_VISUALS = [
  { icon: Search, cue: 'Filter by service, city & price' },
  { icon: CalendarRange, cue: 'Real-time conflict-free slots' },
  { icon: CheckCircle2, cue: 'Instant status & calendar hold' },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-xl space-y-3">
          <p className="type-label">How QueueLess works</p>
          <h2 className="type-section-heading">
            Three quiet steps from search to confirmed slot
          </h2>
          <p className="type-small">
            Designed to replace fragmented phone calls and spreadsheets. Flip any step to see how
            it works underneath.
          </p>
        </div>

        <ol className="grid gap-6 md:grid-cols-3">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Visual = STEP_VISUALS[idx];
            const Icon = Visual.icon;

            return (
              <li key={item.step}>
                <FlipCard
                  fullWidth
                  height={236}
                  radius={16}
                  background="#FFFFFF"
                  color="#19231D"
                  shadowColor="#19231D"
                  shadowOpacity={0.06}
                  tiltMax={6}
                  glareOpacity={0.09}
                  hoverScale={1.015}
                  ariaLabel={`Step ${item.step} ${item.title}. Flip for details.`}
                  front={
                    <div className="flex h-full flex-col justify-between p-6 border-t-2 border-[#234B38]/30">
                      <div className="flex items-center justify-between">
                        <span className="font-display text-2xl font-medium text-[#234B38]">
                          {item.step}
                        </span>
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#DDE8DF] text-[#193B2A]">
                          <Icon className="h-4 w-4" />
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-lg font-semibold text-[#19231D]">{item.title}</h3>
                        <p className="text-sm leading-relaxed text-[#737D76] line-clamp-3">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center rounded-md bg-[#EEF1ED] px-2.5 py-1 text-xs font-medium text-[#193B2A]">
                          {Visual.cue}
                        </span>
                        <RotateCw className="h-3.5 w-3.5 text-[#737D76]" />
                      </div>
                    </div>
                  }
                  back={
                    <div className="flex h-full flex-col justify-between bg-[#234B38] p-6 text-white">
                      <div className="space-y-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#DDE8DF]">
                          Step {item.step} • {item.backTitle}
                        </p>
                        <ul className="space-y-2 text-xs leading-relaxed text-[#DDE8DF]">
                          {item.backPoints.map((pt) => (
                            <li key={pt}>✓ {pt}</li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        href="/explore"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#DDE8DF] transition-colors"
                      >
                        Try discovery now
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  }
                />
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
