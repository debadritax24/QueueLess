import { Check } from 'lucide-react';
import { PLATFORM_BENEFITS } from '@/lib/constants';

export function BenefitsSection() {
  return (
    <section className="border-y border-[#E7EAE6] bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5 space-y-4">
            <p className="type-label">Why QueueLess</p>
            <h2 className="type-section-heading">
              Scheduling clarity for both customers and small teams
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#737D76]">
              Manual booking breaks down the moment two requests overlap or a cancellation goes
              unrecorded. QueueLess keeps availability truthful at every step.
            </p>
          </div>

          <div className="lg:col-span-7 grid gap-x-8 gap-y-8 sm:grid-cols-2">
            {PLATFORM_BENEFITS.map((benefit) => (
              <div key={benefit.title} className="space-y-2 border-t border-[#E7EAE6] pt-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DDE8DF] text-[#193B2A]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="text-sm font-semibold text-[#19231D]">{benefit.title}</h3>
                </div>
                <p className="text-sm leading-relaxed text-[#737D76] pl-7">
                  {benefit.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
