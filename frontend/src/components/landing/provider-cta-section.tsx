import Link from 'next/link';
import { ArrowRight, CalendarCheck, SlidersHorizontal, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ProviderCtaSection() {
  return (
    <section id="for-businesses" className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl bg-[#234B38] text-white">
          <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-12 lg:items-center lg:p-16">
            <div className="lg:col-span-7 space-y-6">
              <span className="inline-flex items-center rounded-full bg-[#193B2A] px-3 py-1 text-xs font-medium text-[#DDE8DF]">
                For service providers &amp; studios
              </span>

              <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] leading-[1.15] text-white">
                Your business. Your schedule. Simplified.
              </h2>

              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-[#DDE8DF]">
                Publish your services with custom durations and buffers, define weekly working hours
                or holiday closures, and review incoming bookings from one dedicated workspace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="lg"
                  className="bg-white text-[#193B2A] hover:bg-[#DDE8DF]"
                  asChild
                >
                  <Link href="/register?role=provider">
                    Join as a provider
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="ghost"
                  className="text-[#DDE8DF] hover:bg-[#193B2A] hover:text-white"
                  asChild
                >
                  <Link href="/login">Provider sign in</Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl border border-white/15 bg-[#193B2A]/80 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#DDE8DF]">
                    Provider Studio Preview
                  </span>
                  <span className="rounded-full bg-[#DDE8DF]/15 px-2.5 py-0.5 text-[11px] text-[#DDE8DF]">
                    Zero double-booking
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex items-start gap-3 rounded-lg bg-white/5 p-3">
                    <SlidersHorizontal className="h-4 w-4 text-[#DDE8DF] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-white">Custom durations &amp; buffers</p>
                      <p className="text-xs text-[#DDE8DF]/80">
                        Automatic cleanup gaps between consecutive appointments
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-lg bg-white/5 p-3">
                    <CalendarCheck className="h-4 w-4 text-[#DDE8DF] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-white">Weekly shifts &amp; holiday overrides</p>
                      <p className="text-xs text-[#DDE8DF]/80">
                        Split schedules and closed dates updated in real time
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-lg bg-white/5 p-3">
                    <Users className="h-4 w-4 text-[#DDE8DF] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-white">Approve or auto-confirm</p>
                      <p className="text-xs text-[#DDE8DF]/80">
                        Accept, reject, complete, or release cancelled slots cleanly
                      </p>
                    </div>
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
