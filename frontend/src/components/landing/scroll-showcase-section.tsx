'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ScrollExpand from '@/components/react-bits/ScrollExpand';
import { Button } from '@/components/ui/button';

export function ScrollShowcaseSection() {
  return (
    <section aria-label="QueueLess scheduling stage" className="bg-[#F7F8F6]">
      <ScrollExpand
        src="/images/queueless-expand-hero.svg"
        alt="QueueLess calm appointment schedule architecture"
        title="One calm calendar."
        scrollHint="Scroll to explore"
        startWidth={78}
        startHeight={68}
        startRadius={22}
        endRadius={0}
        mediaZoom={1.18}
        scrollDistance={0.75}
        holdDistance={0.18}
        smoothing={0.1}
        overlayScrim={0.55}
        useWindowScroll
      >
        <div className="mx-auto max-w-2xl space-y-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#DDE8DF]">
            QueueLess Scheduling Engine
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-medium tracking-[-0.02em] leading-[1.1]">
            Every slot verified before you arrive.
          </h2>
          <p className="mx-auto max-w-xl text-sm sm:text-base leading-relaxed text-[#DDE8DF]">
            From neighborhood dental clinics to independent tutors and salons, every open time
            reflects real working hours and instant conflict protection.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              size="lg"
              className="bg-white text-[#193B2A] hover:bg-[#DDE8DF]"
              asChild
            >
              <Link href="/explore">
                Browse open slots
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:border-white/50"
              asChild
            >
              <Link href="/register?role=provider">List your business</Link>
            </Button>
          </div>
        </div>
      </ScrollExpand>
    </section>
  );
}
