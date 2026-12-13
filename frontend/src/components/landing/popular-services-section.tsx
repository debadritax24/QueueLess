'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  ExpandableBookingList,
  type ExpandableBookingItem,
} from '@/components/shared/expandable-booking-list';
import { MOCK_FEATURED_PROVIDERS } from '@/data/mock-providers';
import { apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { ServiceItem } from '@/types/api';

function buildInitials(text: string): string {
  return (
    text
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'QL'
  );
}

const FALLBACK_SERVICES: ExpandableBookingItem[] = MOCK_FEATURED_PROVIDERS.slice(0, 4).map((p) => {
  const svc = p.services[0];
  return {
    id: svc.id,
    kind: 'service',
    title: svc.name,
    subtitle: `${p.business_name} • ${p.city}`,
    categoryLabel: p.category_label,
    description: svc.description || p.description,
    priceLabel: formatCurrency(svc.price_cents, p.currency),
    durationLabel: `${svc.duration_minutes} mins`,
    cityLabel: p.city,
    timezoneLabel: 'Asia/Kolkata',
    initials: p.initials,
    href: `/providers/${p.slug}?service=${svc.id}`,
    providerId: p.id,
    serviceId: svc.id,
    providerSlug: p.slug,
    sampleSlots: p.sample_slots,
  };
});

export function PopularServicesSection() {
  const [items, setItems] = useState<ExpandableBookingItem[]>(FALLBACK_SERVICES);

  useEffect(() => {
    let active = true;
    apiRequest<ServiceItem[]>('/services?limit=4')
      .then((res) => {
        if (!active || res.data.length === 0) return;
        setItems(
          res.data.map((s) => ({
            id: s.id,
            kind: 'service',
            title: s.name,
            subtitle: `${s.provider?.business_name ?? 'Verified Studio'} • ${s.provider?.city ?? 'India'}`,
            categoryLabel: s.category,
            description:
              s.description ||
              'Reserve a dedicated conflict-free appointment slot online in IST.',
            priceLabel: formatCurrency(s.price_cents, s.currency),
            durationLabel: `${s.duration_minutes} mins`,
            cityLabel: s.provider?.city ?? 'India',
            timezoneLabel: s.provider?.timezone ?? 'Asia/Kolkata',
            initials: buildInitials(s.provider?.business_name ?? s.name),
            href: `/providers/${s.provider?.slug ?? s.provider_id}?service=${s.id}`,
            providerId: s.provider_id,
            serviceId: s.id,
            providerSlug: s.provider?.slug ?? s.provider_id,
          }))
        );
      })
      .catch(() => {
        // Keep curated showcase services when offline
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="services"
      className="bg-background min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 border-t border-border/60 snap-start"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mx-auto max-w-3xl">
          <div className="space-y-2">
            <p className="type-label">Instant Booking Preview</p>
            <h2 className="type-section-heading">Click any service to view &amp; book</h2>
            <p className="text-sm text-muted-foreground">
              Expand a service card to inspect duration, pricing, and open IST slots right away.
            </p>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:text-accent transition-colors shrink-0"
          >
            Browse all services <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <ExpandableBookingList items={items} layout="list" />
      </div>
    </section>
  );
}
