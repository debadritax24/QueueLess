'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import { IconArrowRight, IconShieldCheck } from '@tabler/icons-react';
import { useAuth } from '@/components/auth/auth-provider';
import { LiquidGlass } from '@/components/ui/liquid-glass';

const GLASS_SHADOW =
  'shadow-[0_10px_40px_rgb(0_0_0/0.22),inset_0_1px_0_rgb(255_255_255/0.35)]';

export function HeroSection() {
  const router = useRouter();
  const { openSignInModal, profile } = useAuth();
  const [query, setQuery] = useState('');
  const reduceMotion = useReducedMotion();
  const interaction = reduceMotion
    ? {}
    : { whileHover: { scale: 1.03 }, whileTap: { scale: 0.97 } };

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
    <section
      id="hero"
      className="relative isolate flex min-h-[100dvh] flex-col justify-center overflow-hidden hero-aurora-bg pt-24 pb-14 sm:pt-28 sm:pb-16 text-white snap-start"
    >
      {/* Subtle architectural grid lines & 4 corner white square intersection dots */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        <div className="relative h-full w-full">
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
        {/* Top LiquidGlass Refractive Pill Badge */}
        <div className="mb-7 flex justify-center">
          <motion.div {...interaction} className="inline-flex rounded-full">
            <Link
              href="/explore"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF5E4]"
            >
              <LiquidGlass
                surface="dark"
                tint={0.12}
                scale={24}
                bevelDepth={10}
                aberration={2}
                className={GLASS_SHADOW}
                contentClassName="flex items-center gap-2 py-1.5 pr-3.5 pl-1.5 text-xs sm:text-[13px]"
              >
                <span className="rounded-full bg-[#FFF5E4] px-2 py-0.5 text-[11px] font-semibold text-[#850E35]">
                  New
                </span>
                <span className="text-white/90">Free instant IST slot booking</span>
                <IconArrowRight className="size-3.5 text-white/75" stroke={1.8} />
              </LiquidGlass>
            </Link>
          </motion.div>
        </div>

        {/* Centered Editorial Serif Headline */}
        <h1 className="mx-auto max-w-3xl font-serif text-4xl font-normal tracking-[-0.025em] leading-[1.05] text-white sm:text-6xl lg:text-[4.35rem] [text-shadow:0_2px_20px_rgb(0_0_0/0.25)] animate-fade-up">
          Book, schedule, &amp; manage with one calm app
        </h1>

        {/* Subheadline */}
        <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-zinc-200/85 sm:text-base [text-shadow:0_1px_10px_rgb(0_0_0/0.28)]">
          Join thousands across India managing their time better with instant IST slot booking,
          smart buffer scheduling, and zero hidden fees.
        </p>

        {/* LiquidGlass Refractive Discovery Pill Form */}
        <div className="mx-auto mt-9 max-w-md">
          <LiquidGlass
            surface="dark"
            tint={0.1}
            scale={28}
            bevelDepth={12}
            aberration={3}
            className={GLASS_SHADOW}
          >
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 p-1.5"
              role="search"
              aria-label="Search providers or services"
            >
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search clinic, salon, or city"
                aria-label="Search service or city"
                className="h-10 flex-1 min-w-0 bg-transparent px-4 text-sm text-white placeholder:text-zinc-300/75 focus:outline-none"
              />
              <motion.button
                {...interaction}
                type="submit"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/15 px-5 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF5E4]"
              >
                Search
              </motion.button>
            </form>
          </LiquidGlass>
        </div>

        {/* Primary CTA Pair: Get Started opens Sign-In popup (or Dashboard if signed in) */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <motion.div {...interaction}>
            <button
              type="button"
              onClick={() => openSignInModal()}
              className="inline-flex items-center gap-2 rounded-full bg-[#FFF5E4] px-6 py-2.5 text-xs sm:text-sm font-semibold text-[#850E35] shadow-sm transition-colors hover:bg-[#FFC4C4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF5E4]"
            >
              <span>{profile ? 'Go to Dashboard' : 'Get Started'}</span>
              <IconArrowRight className="size-3.5" stroke={2} />
            </button>
          </motion.div>

          <motion.div {...interaction}>
            <Link
              href="/explore"
              className="inline-block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF5E4]"
            >
              <LiquidGlass
                surface="dark"
                tint={0.16}
                scale={28}
                bevelDepth={10}
                className={GLASS_SHADOW}
                contentClassName="flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]"
              >
                <span>Explore live slots</span>
                <IconArrowRight className="size-3.5" stroke={1.8} />
              </LiquidGlass>
            </Link>
          </motion.div>

          <motion.div {...interaction}>
            <Link
              href="/register?role=provider"
              className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-xs sm:text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF5E4]"
            >
              List your business
            </Link>
          </motion.div>
        </div>

        {/* Trust Note directly beneath */}
        <p className="mt-6 inline-flex items-center justify-center gap-1.5 text-xs text-zinc-300/80">
          <IconShieldCheck className="size-3.5 text-zinc-200" stroke={1.75} />
          <span>Conflict-free PostgreSQL locks. No hidden fees.</span>
        </p>
      </div>
    </section>
  );
}
