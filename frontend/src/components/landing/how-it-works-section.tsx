import { CalendarRange, CheckCircle2, Search } from 'lucide-react';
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
            Designed to replace fragmented phone calls and spreadsheets with one dependable rhythm.
          </p>
        </div>

        <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Visual = STEP_VISUALS[idx];
            const Icon = Visual.icon;
            return (
              <li
                key={item.step}
                className="relative border-t-2 border-[#234B38]/25 pt-6 space-y-4"
              >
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
                  <p className="text-sm leading-relaxed text-[#737D76]">{item.description}</p>
                </div>

                <div className="inline-flex items-center rounded-md bg-[#EEF1ED] px-2.5 py-1 text-xs font-medium text-[#193B2A]">
                  {Visual.cue}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
