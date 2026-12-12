'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const LEADERS = [
  {
    id: 'kavya',
    name: 'Dr. Kavya Nair',
    role: 'Lead Dentist at Indiranagar Dental Studio',
    image: '/images/landing/leader-1.jpg',
    slug: 'indiranagar-dental-studio',
    quote:
      '“We stopped losing an hour every afternoon to WhatsApp reschedules. Patients pick verified IST slots directly.”',
  },
  {
    id: 'rohan',
    name: 'Rohan Deshmukh',
    role: 'Founder at Bandra Botanics Salon',
    image: '/images/landing/leader-2.jpg',
    slug: 'bandra-botanics-salon',
    quote:
      '“Cleanup buffers and automatic slot release after cancellations cut our empty mid-day gaps in half.”',
  },
  {
    id: 'siddharth',
    name: 'Siddharth Iyer',
    role: 'Director at Sankalp Math & CS Studio',
    image: '/images/landing/leader-3.jpg',
    slug: 'sankalp-math-cs-studio',
    quote:
      '“Students across India book 60-minute prep sessions in IST without calling back and forth to confirm.”',
  },
] as const;

export function TestimonialsCarouselSection() {
  const [centerIdx, setCenterIdx] = useState(1);

  const prev = () => setCenterIdx((i) => (i - 1 + LEADERS.length) % LEADERS.length);
  const next = () => setCenterIdx((i) => (i + 1) % LEADERS.length);

  // Arrange 3 slots [left, center, right]
  const leftIdx = (centerIdx - 1 + LEADERS.length) % LEADERS.length;
  const rightIdx = (centerIdx + 1) % LEADERS.length;
  const visibleSlots = [
    { item: LEADERS[leftIdx], isCenter: false, idx: leftIdx },
    { item: LEADERS[centerIdx], isCenter: true, idx: centerIdx },
    { item: LEADERS[rightIdx], isCenter: false, idx: rightIdx },
  ];

  const activeLeader = LEADERS[centerIdx];

  return (
    <section
      id="leaders"
      className="bg-surface-warm min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 border-b border-border snap-start"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-3">
          <h2 className="type-section-heading">Trusted by Local Leaders</h2>
          <p className="mx-auto max-w-xl text-sm text-muted-foreground">
            {activeLeader.quote}
          </p>
        </div>

        {/* Three Portrait Cards with center full-color spotlight & faded grayscale flanks (00:05) */}
        <div className="mx-auto max-w-5xl grid gap-6 md:grid-cols-3 items-stretch">
          {visibleSlots.map(({ item, isCenter, idx }) => (
            <div
              key={item.id}
              className={cn(
                'group flex flex-col justify-between transition-all duration-300',
                isCenter
                  ? 'opacity-100 scale-100'
                  : 'opacity-45 grayscale hover:opacity-75 hidden md:flex'
              )}
            >
              {isCenter ? (
                <div className="overflow-hidden rounded-xl border border-border bg-card aspect-square">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCenterIdx(idx)}
                  aria-label={`Focus testimonial from ${item.name}`}
                  className="overflow-hidden rounded-xl border border-border bg-card aspect-square text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </button>
              )}

              <div className="mt-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{item.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.role}</p>
                </div>

                <Link
                  href={`/providers/${item.slug}`}
                  aria-label={`View ${item.name} provider page`}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border bg-card text-[11px] font-bold text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                >
                  in
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Carousel Navigation Circles (00:06) */}
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={prev}
            aria-label="Previous testimonial"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next testimonial"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
