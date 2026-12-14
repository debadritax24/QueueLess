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
        contentAlwaysVisible
        useWindowScroll
      >
        <div className="mx-auto max-w-2xl space-y-4 text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#FFC4C4]">
            About QueueLess India
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] sm:text-5xl">
            Built for Indian neighborhood service businesses.
          </h1>
          <p className="text-sm leading-relaxed text-zinc-200 sm:text-base">
            QueueLess replaces scattered phone calls, WhatsApp chats, and manual registers with
            truthful IST availability and conflict-free online booking.
          </p>
        </div>
      </ScrollExpand>

      <div className="mx-auto max-w-5xl space-y-10 px-4 py-14 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <FlipCard
            fullWidth
            height={268}
            radius={20}
            tiltMax={5}
            glareOpacity={0.12}
            ariaLabel="For customers card. Click or press Enter to flip for details."
            front={
              <div className="flex h-full flex-col justify-between rounded-[20px] p-6">
                <div className="flex items-center justify-between">
                  <span className="type-label">For Customers</span>
                  <RotateCw className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-serif text-2xl font-normal text-foreground">
                    Discover &amp; book calmly
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Compare approved local businesses, ₹ prices, and open time slots in seconds.
                  </p>
                </div>
              </div>
            }
            back={
              <div className="flex h-full flex-col justify-between rounded-[20px] bg-surface-warm p-6">
                <ul className="space-y-2 text-xs text-foreground/85 sm:text-sm">
                  <li>✓ Real-time open slots in IST (Asia/Kolkata)</li>
                  <li>✓ Reschedule or cancel cleanly with instant slot release</li>
                  <li>✓ Full status timeline for every booking</li>
                </ul>
                <Button size="sm" variant="default" asChild>
                  <Link href="/explore">
                    Explore services <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            }
          />

          <FlipCard
            fullWidth
            height={268}
            radius={20}
            tiltMax={5}
            glareOpacity={0.12}
            ariaLabel="For businesses card. Click or press Enter to flip for details."
            front={
              <div className="flex h-full flex-col justify-between rounded-[20px] p-6">
                <div className="flex items-center justify-between">
                  <span className="type-label">For Small Businesses</span>
                  <RotateCw className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-serif text-2xl font-normal text-foreground">
                    Own your daily calendar
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Configure services, buffer intervals, weekly shifts, and festival closures.
                  </p>
                </div>
              </div>
            }
            back={
              <div className="flex h-full flex-col justify-between rounded-[20px] bg-[#850E35] p-6 text-[#FFF5E4]">
                <ul className="space-y-2 text-xs text-[#FFF5E4]/90 sm:text-sm">
                  <li>✓ Zero overlapping double bookings at DB level</li>
                  <li>✓ Accept, reject, or auto-confirm incoming requests</li>
                  <li>✓ Admin verification &amp; moderation built in</li>
                </ul>
                <Button size="sm" variant="mint" asChild>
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
