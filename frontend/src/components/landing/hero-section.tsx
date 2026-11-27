'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, MapPin, ShieldCheck } from 'lucide-react';
import { DiscoverySearchBar } from '@/components/shared/search-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const PREVIEW_DAYS = [
  { id: 'today', label: 'Today', dateNum: '27', slots: ['09:30', '10:30', '14:30', '15:15'] },
  { id: 'tomorrow', label: 'Tomorrow', dateNum: '28', slots: ['10:00', '11:15', '13:30', '16:00'] },
  { id: 'mon', label: 'Mon', dateNum: '30', slots: ['09:00', '11:30', '14:00', '16:30'] },
];

const RESERVED_PREVIEW_SLOT = '10:30';

export function HeroSection() {
  const [selectedDayId, setSelectedDayId] = useState(PREVIEW_DAYS[0].id);
  const [selectedSlot, setSelectedSlot] = useState('14:30');

  const activeDay = PREVIEW_DAYS.find((d) => d.id === selectedDayId) ?? PREVIEW_DAYS[0];

  return (
    <section className="border-b border-[#E7EAE6] bg-[#F7F8F6] py-14 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left: Editorial Copy + Search */}
          <div className="lg:col-span-7 space-y-7 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DDE8DF] bg-[#DDE8DF]/60 px-3.5 py-1 text-xs font-medium text-[#193B2A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#234B38]" />
              Less waiting. Better scheduling.
            </div>

            <div className="space-y-4">
              <h1 className="type-display max-w-2xl">
                Your time deserves better.
              </h1>
              <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#737D76]">
                Find the right service, choose a time that works, and book without the
                back-and-forth. Your next appointment is just a few clicks away.
              </p>
            </div>

            <DiscoverySearchBar className="max-w-2xl" />

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" asChild>
                <Link href="/explore">
                  Explore services
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/register?role=provider">List your business</Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[#737D76]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#234B38]" />
                Conflict-protected slot locks
              </span>
              <span>Clinics • Salons • Tutors • Repairs</span>
            </div>
          </div>

          {/* Right: Calm Interactive Booking Preview */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E7EAE6] bg-white p-5 sm:p-6 shadow-calm space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#E7EAE6] pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#DDE8DF] text-xs font-semibold text-[#193B2A]">
                      HC
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#19231D]">Harbor Care Dental</p>
                      <p className="text-xs text-[#737D76] inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> Seattle • Sample Preview
                      </p>
                    </div>
                  </div>
                </div>
                <Badge variant="sage">30 min • $75</Badge>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#737D76]">1. Pick a day</p>
                <div className="grid grid-cols-3 gap-2">
                  {PREVIEW_DAYS.map((day) => {
                    const active = day.id === activeDay.id;
                    return (
                      <button
                        key={day.id}
                        type="button"
                        onClick={() => {
                          setSelectedDayId(day.id);
                          const firstOpen =
                            day.slots.find((s) => s !== RESERVED_PREVIEW_SLOT) ?? day.slots[0];
                          setSelectedSlot(firstOpen);
                        }}
                        className={`rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B38] ${
                          active
                            ? 'border-[#234B38] bg-[#DDE8DF]/50 text-[#193B2A]'
                            : 'border-[#E7EAE6] bg-[#F7F8F6] text-[#19231D] hover:bg-[#EEF1ED]'
                        }`}
                      >
                        <div className="text-[11px] text-[#737D76]">{day.label}</div>
                        <div className="text-sm font-semibold">Nov {day.dateNum}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#737D76]">2. Available windows</span>
                  <span className="text-[#737D76]">Live availability</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {activeDay.slots.map((slot) => {
                    const isBooked =
                      activeDay.id === 'today' && slot === RESERVED_PREVIEW_SLOT;
                    const isPicked = selectedSlot === slot && !isBooked;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={isBooked}
                        onClick={() => setSelectedSlot(slot)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B38] ${
                          isBooked
                            ? 'cursor-not-allowed border-[#E7EAE6] bg-[#EEF1ED] text-[#737D76]/60 line-through'
                            : isPicked
                            ? 'border-[#234B38] bg-[#234B38] text-white'
                            : 'border-[#E7EAE6] bg-white text-[#19231D] hover:border-[#234B38]/50 hover:bg-[#F7F8F6]'
                        }`}
                      >
                        <span>{slot}</span>
                        {isBooked ? (
                          <span className="text-[11px] no-underline">Taken</span>
                        ) : isPicked ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <span className="text-[11px] text-[#737D76]">Open</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#EEF1ED] p-3.5">
                <div className="text-xs">
                  <p className="font-semibold text-[#19231D]">
                    {activeDay.label} at {selectedSlot}
                  </p>
                  <p className="text-[#737D76]">Ultrasonic Cleaning • Instant hold check</p>
                </div>
                <Button size="sm" asChild>
                  <Link href="/providers/harbor-care-dental">Continue</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
