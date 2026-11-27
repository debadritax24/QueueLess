'use client';

import { Check, RotateCw } from 'lucide-react';
import FlipCard from '@/components/react-bits/FlipCard';
import { PLATFORM_BENEFITS } from '@/lib/constants';

export function BenefitsSection() {
  return (
    <section className="border-y border-[#E7EAE6] bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-4 space-y-4">
            <p className="type-label">Why QueueLess</p>
            <h2 className="type-section-heading">
              Scheduling clarity for both customers and small teams
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#737D76]">
              Manual booking breaks down the moment two requests overlap or a cancellation goes
              unrecorded. Flip any benefit card to see how QueueLess protects every time slot.
            </p>
          </div>

          <div className="lg:col-span-8 grid gap-4 sm:grid-cols-2">
            {PLATFORM_BENEFITS.map((benefit) => (
              <FlipCard
                key={benefit.title}
                fullWidth
                height={156}
                radius={14}
                background="#F7F8F6"
                color="#19231D"
                shadowColor="#19231D"
                shadowOpacity={0.05}
                tiltMax={5}
                glareOpacity={0.08}
                hoverScale={1.015}
                ariaLabel={`${benefit.title} benefit. Flip for platform details.`}
                front={
                  <div className="flex h-full flex-col justify-between p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DDE8DF] text-[#193B2A]">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <h3 className="text-sm font-semibold text-[#19231D]">{benefit.title}</h3>
                      </div>
                      <RotateCw className="h-3 w-3 text-[#737D76] shrink-0 mt-1" />
                    </div>
                    <p className="text-sm leading-relaxed text-[#737D76] pl-7 line-clamp-2">
                      {benefit.description}
                    </p>
                  </div>
                }
                back={
                  <div className="flex h-full flex-col justify-between bg-[#DDE8DF]/65 p-5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#193B2A]">
                      Built-in Guarantee
                    </span>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#19231D]">
                      {benefit.detail}
                    </p>
                  </div>
                }
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
