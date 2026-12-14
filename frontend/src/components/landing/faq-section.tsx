'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus } from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: 'How do I book an appointment on QueueLess?',
    a: 'Search by service, provider, or Indian city on our marketplace, choose a service duration, and pick any open time slot shown in IST. Your reservation is confirmed cleanly without back-and-forth phone calls.',
  },
  {
    q: 'Are there any hidden booking fees?',
    a: 'No. Customers book appointments completely free of charge, and every provider displays transparent ₹ pricing and service duration upfront before you lock a slot.',
  },
  {
    q: 'How does QueueLess prevent two customers from booking the same slot?',
    a: 'Every reservation executes inside an atomic PostgreSQL transaction backed by a partial btree_gist exclusion constraint on provider time ranges. If two users race for the same slot, only one succeeds and the second sees an instant 409 Conflict prompt.',
  },
  {
    q: 'What happens if I cancel or reschedule an appointment?',
    a: 'Cancelled and rejected bookings are automatically excluded from active slot occupancy, reopening that exact time window on the provider calendar immediately.',
  },
  {
    q: 'Can I use QueueLess for my clinic, salon, or tutoring studio?',
    a: 'Yes. Create a Provider account to configure services, cleanup buffers, recurring weekly split shifts, and festival holiday overrides—verified by our admin review workflow.',
  },
] as const;

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <section
      id="faq"
      className="bg-background min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 border-t border-border/60 snap-start"
    >
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center space-y-2.5">
          <h2 className="type-section-heading">Frequently asked questions</h2>
          <p className="text-sm text-muted-foreground">
            Everything you need to know about QueueLess.
          </p>
        </div>

        <div className="divide-y divide-border border-y border-border">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            const triggerId = `faq-trigger-${idx}`;
            const panelId = `faq-panel-${idx}`;
            return (
              <div key={item.q} className="py-5">
                <button
                  id={triggerId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 rounded-md text-left text-sm font-medium text-foreground hover:text-[#850E35] dark:hover:text-[#EE6983] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>{item.q}</span>
                  {isOpen ? (
                    <Minus aria-hidden="true" className="h-4 w-4 shrink-0 text-[#850E35] dark:text-[#EE6983]" />
                  ) : (
                    <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
                  )}
                </button>
                {isOpen && (
                  <p
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    className="pt-3 pr-8 text-sm leading-relaxed text-muted-foreground"
                  >
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Still have questions?{' '}
          <Link
            href="/contact"
            className="inline-flex items-center gap-1 rounded-md font-semibold text-foreground hover:text-[#850E35] dark:hover:text-[#EE6983] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Get in touch <ArrowRight className="h-3 w-3" />
          </Link>
        </p>
      </div>
    </section>
  );
}
