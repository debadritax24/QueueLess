'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin, RotateCw, Star } from 'lucide-react';
import FlipCard from '@/components/react-bits/FlipCard';
import { LoadingCards } from '@/components/state-panels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MOCK_FEATURED_PROVIDERS, type MockFeaturedProvider } from '@/data/mock-providers';
import { apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { ServiceProvider } from '@/types/api';

interface DisplayProvider {
  id: string;
  slug: string;
  business_name: string;
  category_label: string;
  city: string;
  description: string;
  starting_price_cents: number | null;
  currency: string;
  rating?: number;
  review_count?: number;
  next_available_label?: string;
  initials: string;
  avatar_bg: string;
  avatar_fg: string;
  services_preview: Array<{ name: string; duration_minutes: number; price_cents: number }>;
  is_mock: boolean;
}

function toDisplayFromLive(p: ServiceProvider): DisplayProvider {
  const words = p.business_name.trim().split(/\s+/);
  const initials = words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return {
    id: p.id,
    slug: p.slug,
    business_name: p.business_name,
    category_label: p.category,
    city: p.city || 'Remote / Local',
    description: p.description || 'Verified service provider accepting online bookings.',
    starting_price_cents: p.min_price_cents ?? null,
    currency: 'USD',
    initials: initials || 'QL',
    avatar_bg: '#DDE8DF',
    avatar_fg: '#193B2A',
    services_preview: [],
    is_mock: false,
  };
}

function toDisplayFromMock(m: MockFeaturedProvider): DisplayProvider {
  return {
    id: m.id,
    slug: m.slug,
    business_name: m.business_name,
    category_label: m.category_label,
    city: m.city,
    description: m.description,
    starting_price_cents: m.starting_price_cents,
    currency: m.currency,
    rating: m.rating,
    review_count: m.review_count,
    next_available_label: m.next_available_label,
    initials: m.initials,
    avatar_bg: m.avatar_bg,
    avatar_fg: m.avatar_fg,
    services_preview: m.services.map((s) => ({
      name: s.name,
      duration_minutes: s.duration_minutes,
      price_cents: s.price_cents,
    })),
    is_mock: true,
  };
}

export function FeaturedProvidersSection() {
  const [providers, setProviders] = useState<DisplayProvider[]>(() =>
    MOCK_FEATURED_PROVIDERS.map(toDisplayFromMock)
  );
  const [usingMock, setUsingMock] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<ServiceProvider[]>('/providers?limit=6')
      .then((res) => {
        if (!active) return;
        if (res.data.length > 0) {
          setProviders(res.data.map(toDisplayFromLive));
          setUsingMock(false);
        }
      })
      .catch(() => {
        // Remain on centralized mock showcase providers when offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="featured-providers"
      className="border-y border-[#E7EAE6] bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="type-label">Featured providers</p>
              {usingMock && !loading && (
                <Badge variant="secondary" className="text-[11px] font-normal text-[#737D76]">
                  Demo showcase listings
                </Badge>
              )}
            </div>
            <h2 className="type-section-heading">Trusted businesses ready to book</h2>
            <p className="type-small">
              Flip any provider card to inspect available services or open their live calendar.
            </p>
          </div>

          <Button variant="outline" asChild>
            <Link href="/explore">
              Explore all providers
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        {loading && providers.length === 0 ? (
          <LoadingCards count={6} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((p) => (
              <FlipCard
                key={p.id}
                fullWidth
                height={286}
                radius={16}
                background="#F7F8F6"
                color="#19231D"
                shadowColor="#19231D"
                shadowOpacity={0.07}
                tiltMax={6}
                glareOpacity={0.1}
                hoverScale={1.015}
                ariaLabel={`${p.business_name} card. Flip to view services and book.`}
                front={
                  <div className="flex h-full flex-col justify-between p-6">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-semibold"
                            style={{ backgroundColor: p.avatar_bg, color: p.avatar_fg }}
                            aria-hidden="true"
                          >
                            {p.initials}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-base font-semibold text-[#19231D]">
                              {p.business_name}
                            </h3>
                            <p className="truncate text-xs text-[#737D76] inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {p.city}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="shrink-0 capitalize">
                          {p.category_label}
                        </Badge>
                      </div>

                      <p className="text-sm leading-relaxed text-[#737D76] line-clamp-2">
                        {p.description}
                      </p>
                    </div>

                    <div className="space-y-3 border-t border-[#E7EAE6] pt-4">
                      <div className="flex items-center justify-between text-xs">
                        {p.rating ? (
                          <span className="inline-flex items-center gap-1 font-medium text-[#19231D]">
                            <Star className="h-3.5 w-3.5 fill-[#234B38] text-[#234B38]" />
                            {p.rating.toFixed(1)}
                            <span className="text-[#737D76] font-normal">({p.review_count})</span>
                          </span>
                        ) : (
                          <span className="text-[#737D76]">Verified listing</span>
                        )}

                        {p.starting_price_cents !== null ? (
                          <span className="font-medium text-[#19231D]">
                            From {formatCurrency(p.starting_price_cents, p.currency)}
                          </span>
                        ) : (
                          <span className="text-[#737D76]">View services</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[#234B38] font-medium">
                          {p.next_available_label ?? 'Open slots available'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-[#737D76]">
                          <RotateCw className="h-3 w-3" />
                          Flip card
                        </span>
                      </div>
                    </div>
                  </div>
                }
                back={
                  <div className="flex h-full flex-col justify-between bg-white p-6">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#234B38]">
                          Bookable Services
                        </span>
                        <Badge variant="sage">{p.category_label}</Badge>
                      </div>

                      {p.services_preview.length > 0 ? (
                        <ul className="space-y-2.5">
                          {p.services_preview.slice(0, 3).map((s) => (
                            <li
                              key={s.name}
                              className="flex items-center justify-between rounded-lg bg-[#F7F8F6] px-3 py-2 text-xs"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="truncate font-medium text-[#19231D]">{s.name}</p>
                                <p className="text-[#737D76]">{s.duration_minutes} mins</p>
                              </div>
                              <span className="font-semibold text-[#234B38] shrink-0">
                                {formatCurrency(s.price_cents, p.currency)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-[#737D76]">
                          Open this provider&apos;s live schedule to browse services and pick a slot.
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E7EAE6]">
                      <span className="text-xs text-[#737D76] truncate">{p.city}</span>
                      <Button size="sm" asChild>
                        <Link href={`/providers/${p.slug}`}>
                          View &amp; book
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                }
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
