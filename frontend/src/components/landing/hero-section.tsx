'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck } from 'lucide-react';

export function HeroSection() {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/explore?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/explore');
    }
  };

  return (
    <section className="relative overflow-hidden hero-aurora-bg pt-32 pb-24 sm:pt-40 sm:pb-32 text-white">
      {/* Subtle architectural grid lines & 4 corner white square intersection dots */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        <div className="relative h-full w-full">
          {/* Outer faint grid lines */}
          <div className="absolute inset-y-0 left-6 sm:left-14 w-px bg-white/[0.07]" />
          <div className="absolute inset-y-0 right-6 sm:right-14 w-px bg-white/[0.07]" />
          <div className="absolute inset-x-0 top-16 sm:top-20 h-px bg-white/[0.07]" />
          <div className="absolute inset-x-0 bottom-12 sm:bottom-16 h-px bg-white/[0.07]" />

          {/* Four small white square dots marking the central frame intersections */}
          <span className="absolute left-6 sm:left-14 top-16 sm:top-20 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 bg-white/90" />
          <span className="absolute right-6 sm:right-14 top-16 sm:top-20 translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 bg-white/90" />
          <span className="absolute left-6 sm:left-14 bottom-12 sm:bottom-16 -translate-x-1/2 translate-y-1/2 h-1.5 w-1.5 bg-white/90" />
          <span className="absolute right-6 sm:right-14 bottom-12 sm:bottom-16 translate-x-1/2 translate-y-1/2 h-1.5 w-1.5 bg-white/90" />
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
        {/* Top Translucent Pill Badge */}
        <div className="mb-7 flex justify-center">
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-4 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur-md transition-colors hover:bg-white/[0.12] hover:text-white"
          >
            <span>Free instant IST slot booking</span>
            <ArrowRight className="h-3.5 w-3.5 opacity-80" />
          </Link>
        </div>

        {/* Centered Editorial Serif Headline */}
        <h1 className="mx-auto max-w-3xl font-serif text-4xl font-normal tracking-[-0.025em] leading-[1.05] text-white sm:text-6xl lg:text-[4.35rem] animate-fade-up">
          Book, schedule, &amp; manage with one calm app
        </h1>

        {/* Subheadline */}
        <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-zinc-300/85 sm:text-base">
          Join thousands across India managing their time better with instant IST slot booking,
          smart buffer scheduling, and zero hidden fees.
        </p>

        {/* Pill Capture / Discovery Bar matching the video */}
        <form
          onSubmit={handleSubmit}
          className="mx-auto mt-9 flex max-w-md items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] p-1.5 backdrop-blur-md shadow-glow"
          role="search"
          aria-label="Search providers or services"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clinic, salon, or city"
            aria-label="Search service or city"
            className="h-10 flex-1 min-w-0 bg-transparent px-4 text-sm text-white placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-white px-5 text-xs sm:text-sm font-medium text-[#101014] transition-all hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Get Started
          </button>
        </form>

        {/* Trust Note directly beneath form */}
        <p className="mt-5 inline-flex items-center justify-center gap-1.5 text-xs text-zinc-400">
          <ShieldCheck className="h-3.5 w-3.5 text-zinc-300" />
          <span>Conflict-free PostgreSQL locks. No hidden fees.</span>
        </p>
      </div>
    </section>
  );
}
