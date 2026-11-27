'use client';

import Link from 'next/link';
import { ArrowRight, RotateCw } from 'lucide-react';
import FlipCard from '@/components/react-bits/FlipCard';
import ScrollExpand from '@/components/react-bits/ScrollExpand';
import { Button } from '@/components/ui/button';

export default function AboutPage() {
  return (
    <div className="pb-16">
      <ScrollExpand
        src="/images/queueless-about-stage.svg"
        alt="QueueLess architectural calendar overview"
        title="Less waiting. Better scheduling."
        scrollHint="Scroll to read"
        startWidth={82}
        startHeight={64}
        startRadius={20}
        endRadius={0}
        mediaZoom={1.18}
        scrollDistance={0.65}
        holdDistance={0.14}
        overlayScrim={0.58}
        useWindowScroll
      >
        <div className="mx-auto max-w-2xl space-y-4 text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#DDE8DF]">
            About QueueLess
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-[-0.02em]">
            Built for neighborhood service businesses.
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-[#DDE8DF]">
            QueueLess replaces scattered phone calls, chats, and manual spreadsheets with truthful
            availability and conflict-free online booking.
          </p>
        </div>
      </ScrollExpand>

      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 space-y-10">
        <div className="grid gap-6 sm:grid-cols-2">
          <FlipCard
            fullWidth
            height={220}
            radius={16}
            background="#FFFFFF"
            color="#19231D"
            shadowColor="#19231D"
            shadowOpacity={0.07}
            tiltMax={6}
            glareOpacity={0.1}
            ariaLabel="For customers card. Flip for details."
            front={
              <div className="flex h-full flex-col justify-between p-6">
                <div className="flex items-center justify-between">
                  <span className="type-label">For Customers</span>
                  <RotateCw className="h-3.5 w-3.5 text-[#737D76]" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold text-[#19231D]">Discover &amp; book calmly</h2>
                  <p className="text-sm leading-relaxed text-[#737D76]">
                    Compare approved local businesses, prices, and open time slots in seconds.
                  </p>
                </div>
              </div>
            }
            back={
              <div className="flex h-full flex-col justify-between bg-[#EEF1ED] p-6">
                <ul className="space-y-2 text-xs sm:text-sm text-[#19231D]">
                  <li>✓ Real-time open slots in provider timezone</li>
                  <li>✓ Reschedule or cancel cleanly with instant slot release</li>
                  <li>✓ Full status timeline for every booking</li>
                </ul>
                <Button size="sm" asChild>
                  <Link href="/explore">
                    Explore services <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            }
          />

          <FlipCard
            fullWidth
            height={220}
            radius={16}
            background="#FFFFFF"
            color="#19231D"
            shadowColor="#19231D"
            shadowOpacity={0.07}
            tiltMax={6}
            glareOpacity={0.1}
            ariaLabel="For businesses card. Flip for details."
            front={
              <div className="flex h-full flex-col justify-between p-6">
                <div className="flex items-center justify-between">
                  <span className="type-label">For Small Businesses</span>
                  <RotateCw className="h-3.5 w-3.5 text-[#737D76]" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold text-[#19231D]">Own your daily calendar</h2>
                  <p className="text-sm leading-relaxed text-[#737D76]">
                    Configure services, buffer intervals, weekly shifts, and holiday closures.
                  </p>
                </div>
              </div>
            }
            back={
              <div className="flex h-full flex-col justify-between bg-[#234B38] p-6 text-white">
                <ul className="space-y-2 text-xs sm:text-sm text-[#DDE8DF]">
                  <li>✓ Zero overlapping double bookings at DB level</li>
                  <li>✓ Accept, reject, or auto-confirm incoming requests</li>
                  <li>✓ Admin verification &amp; moderation built in</li>
                </ul>
                <Button size="sm" className="bg-white text-[#193B2A] hover:bg-[#DDE8DF]" asChild>
                  <Link href="/register?role=provider">
                    Join as a provider <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            }
          />
        </div>
      </div>
    </div>
  );
}
