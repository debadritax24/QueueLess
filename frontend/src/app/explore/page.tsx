'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';
import {
  ExpandableBookingList,
  type ExpandableBookingItem,
} from '@/components/shared/expandable-booking-list';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/shared/state-panels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MOCK_FEATURED_PROVIDERS } from '@/data/mock-providers';
import { ApiClientError, apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { ServiceItem, ServiceProvider } from '@/types/api';

const VALID_PROVIDER_CATEGORIES = new Set([
  'clinic',
  'salon',
  'tutor',
  'repair',
  'consulting',
  'fitness',
  'other',
]);

function ExploreInner() {
  const searchParams = useSearchParams();
  const initialSort = searchParams.get('sort') ?? 'default';
  const initialTab =
    searchParams.get('tab') === 'services' ||
    ['price_asc', 'price_desc', 'duration_asc'].includes(initialSort)
      ? 'services'
      : 'providers';

  const [tab, setTab] = useState<'providers' | 'services'>(initialTab);
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all');
  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [sort, setSort] = useState(initialSort);
  const [maxDuration, setMaxDuration] = useState('');

  useEffect(() => {
    const nextQ = searchParams.get('q') ?? '';
    const nextCat = searchParams.get('category') ?? 'all';
    const nextCity = searchParams.get('city') ?? '';
    const nextSort = searchParams.get('sort') ?? 'default';
    const nextTabParam = searchParams.get('tab');

    setQ(nextQ);
    setCategory(VALID_PROVIDER_CATEGORIES.has(nextCat) ? nextCat : 'all');
    setCity(nextCity);
    setSort(nextSort);
    if (
      nextTabParam === 'services' ||
      ['price_asc', 'price_desc', 'duration_asc'].includes(nextSort)
    ) {
      setTab('services');
    } else {
      setTab('providers');
    }
  }, [searchParams]);

  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [usingOfflineCatalog, setUsingOfflineCatalog] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [debouncedFilters, setDebouncedFilters] = useState({ q, city, maxDuration });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedFilters({ q, city, maxDuration });
    }, 220);
    return () => clearTimeout(timer);
  }, [q, city, maxDuration]);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setFilterError(null);

      const { q: dq, city: dCity, maxDuration: dMaxDuration } = debouncedFilters;
      const parsedDuration = dMaxDuration ? Number(dMaxDuration) : undefined;
      const validDuration =
        parsedDuration !== undefined &&
        Number.isInteger(parsedDuration) &&
        parsedDuration >= 5 &&
        parsedDuration <= 480
          ? parsedDuration
          : undefined;

      try {
        const pParams = new URLSearchParams();
        if (dq.trim()) pParams.set('q', dq.trim());
        if (category !== 'all' && VALID_PROVIDER_CATEGORIES.has(category)) {
          pParams.set('category', category);
        }
        if (dCity.trim()) pParams.set('city', dCity.trim());

        const sParams = new URLSearchParams();
        if (dq.trim()) sParams.set('q', dq.trim());
        if (category !== 'all' && VALID_PROVIDER_CATEGORIES.has(category)) {
          sParams.set('category', category);
        }
        if (dCity.trim()) sParams.set('city', dCity.trim());
        if (validDuration !== undefined) sParams.set('maxDuration', String(validDuration));
        if (sort !== 'default') sParams.set('sort', sort);

        const [provRes, svcRes] = await Promise.all([
          apiRequest<ServiceProvider[]>(`/providers?${pParams.toString()}`, { signal }),
          apiRequest<ServiceItem[]>(`/services?${sParams.toString()}`, { signal }),
        ]);
        if (signal?.aborted) return;
        setProviders(provRes.data);
        setServices(svcRes.data);
        setUsingOfflineCatalog(false);
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        if (err instanceof ApiClientError && err.status < 500) {
          setFilterError(err.message);
          setUsingOfflineCatalog(false);
          return;
        }

        const qLower = dq.trim().toLowerCase();
        const cityLower = dCity.trim().toLowerCase();

        const filteredMocks = MOCK_FEATURED_PROVIDERS.filter((m) => {
          const matchesCategory = category === 'all' || m.category === category;
          const matchesCity = !cityLower || m.city.toLowerCase().includes(cityLower);
          const matchesQuery =
            !qLower ||
            m.business_name.toLowerCase().includes(qLower) ||
            m.description.toLowerCase().includes(qLower) ||
            m.category_label.toLowerCase().includes(qLower) ||
            m.services.some((s) => s.name.toLowerCase().includes(qLower));
          return matchesCategory && matchesCity && matchesQuery;
        });

        const mappedProviders: ServiceProvider[] = filteredMocks.map((m) => ({
          id: m.id,
          user_id: m.id,
          business_name: m.business_name,
          slug: m.slug,
          category: m.category,
          description: m.description,
          address: null,
          city: m.city,
          phone: null,
          timezone: 'Asia/Kolkata',
          approval_status: 'approved',
          auto_confirm_bookings: false,
          status_reason: null,
          active_service_count: m.services.length,
          min_price_cents: m.starting_price_cents,
        }));

        let mappedServices: ServiceItem[] = filteredMocks.flatMap((m) =>
          m.services.map((s) => ({
            id: s.id,
            provider_id: m.id,
            name: s.name,
            description: s.description,
            category: m.category_label,
            duration_minutes: s.duration_minutes,
            buffer_minutes: 0,
            price_cents: s.price_cents,
            currency: m.currency,
            is_active: true,
            provider: {
              id: m.id,
              business_name: m.business_name,
              slug: m.slug,
              category: m.category,
              city: m.city,
              timezone: 'Asia/Kolkata',
            },
          }))
        );

        if (validDuration !== undefined) {
          mappedServices = mappedServices.filter((s) => s.duration_minutes <= validDuration);
        }
        if (sort === 'price_asc') mappedServices.sort((a, b) => a.price_cents - b.price_cents);
        if (sort === 'price_desc') mappedServices.sort((a, b) => b.price_cents - a.price_cents);
        if (sort === 'duration_asc')
          mappedServices.sort((a, b) => a.duration_minutes - b.duration_minutes);

        setProviders(mappedProviders);
        setServices(mappedServices);
        setUsingOfflineCatalog(true);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [debouncedFilters, category, sort]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const providerCards = useMemo<ExpandableBookingItem[]>(
    () =>
      providers.map((p) => {
        const isMock = p.id.startsWith('mock-');
        const mockMatch = isMock
          ? MOCK_FEATURED_PROVIDERS.find((m) => m.id === p.id || m.slug === p.slug)
          : undefined;
        const initials =
          mockMatch?.initials ??
          (p.business_name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() ?? '')
            .join('') ||
            'QL');
        return {
          id: p.id,
          kind: 'provider',
          title: p.business_name,
          subtitle: `${p.city || 'India'} • ${p.active_service_count ?? 0} active services`,
          categoryLabel: p.category,
          description:
            p.description || 'Verified local business accepting conflict-free online bookings.',
          priceLabel:
            p.min_price_cents !== null && p.min_price_cents !== undefined
              ? `From ${formatCurrency(p.min_price_cents, 'INR')}`
              : 'View pricing',
          cityLabel: p.city || 'India',
          timezoneLabel: p.timezone,
          initials,
          href: `/providers/${p.slug}`,
          providerId: p.id,
          providerSlug: p.slug,
          servicesPreview: mockMatch?.services.map((s) => ({
            id: s.id,
            name: s.name,
            duration_minutes: s.duration_minutes,
            price_cents: s.price_cents,
            currency: mockMatch.currency,
          })),
        };
      }),
    [providers]
  );

  const serviceCards = useMemo<ExpandableBookingItem[]>(
    () =>
      services.map((s) => {
        const isMock = s.id.startsWith('mock-') || s.provider_id.startsWith('mock-');
        const mockMatch = isMock
          ? MOCK_FEATURED_PROVIDERS.find(
              (m) => m.id === s.provider_id || m.slug === s.provider?.slug
            )
          : undefined;
        const initials =
          mockMatch?.initials ??
          ((s.provider?.business_name ?? s.name)
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() ?? '')
            .join('') ||
            'QL');
        return {
          id: s.id,
          kind: 'service',
          title: s.name,
          subtitle: `${s.provider?.business_name ?? 'Verified Provider'} • ${s.provider?.city || 'India'}`,
          categoryLabel: s.category,
          description:
            s.description ||
            'Reserve a dedicated conflict-free appointment slot online with live IST availability.',
          priceLabel: formatCurrency(s.price_cents, s.currency),
          durationLabel: `${s.duration_minutes} mins`,
          cityLabel: s.provider?.city || 'India',
          timezoneLabel: s.provider?.timezone || 'Asia/Kolkata',
          initials,
          href: `/providers/${s.provider?.slug ?? s.provider_id}?service=${s.id}`,
          providerId: s.provider_id,
          serviceId: s.id,
          providerSlug: s.provider?.slug ?? s.provider_id,
          sampleSlots: mockMatch?.sample_slots,
        };
      }),
    [services]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1.5">
          <p className="type-label">Marketplace</p>
          <h1 className="type-page-heading">Discover Providers &amp; Services</h1>
          <p className="type-small">
            Filter verified providers by category, city, duration, and transparent starting price.
            Click any card to view details and book.
          </p>
        </div>
        {usingOfflineCatalog && (
          <Badge variant="sage" className="self-start sm:self-auto">
            Offline showcase catalog (backend unreachable)
          </Badge>
        )}
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search provider or service..."
              className="pl-10"
            />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger>
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="clinic">Healthcare / Clinic</SelectItem>
              <SelectItem value="salon">Beauty, Hair &amp; Salon</SelectItem>
              <SelectItem value="tutor">Education &amp; Tutoring</SelectItem>
              <SelectItem value="repair">Home &amp; Tech Repairs</SelectItem>
              <SelectItem value="fitness">Fitness</SelectItem>
              <SelectItem value="consulting">Consulting</SelectItem>
              <SelectItem value="other">Pet Care &amp; Other</SelectItem>
            </SelectContent>
          </Select>
          <Input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City (e.g. Bengaluru)"
          />
          <Select
            value={sort}
            onValueChange={(v) => {
              setSort(v);
              if (v !== 'default') setTab('services');
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Sort services" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default Order</SelectItem>
              <SelectItem value="price_asc">Price: Low to High</SelectItem>
              <SelectItem value="price_desc">Price: High to Low</SelectItem>
              <SelectItem value="duration_asc">Shortest Duration</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'providers' | 'services')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="providers">Providers ({providers.length})</TabsTrigger>
            <TabsTrigger value="services">Services ({services.length})</TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Max duration (min):</span>
            <Input
              type="number"
              min={5}
              max={480}
              value={maxDuration}
              onChange={(e) => setMaxDuration(e.target.value)}
              placeholder="e.g. 60"
              className="h-8 w-24"
            />
          </div>
        </div>

        {filterError && <ErrorBanner message={filterError} />}

        <TabsContent value="providers">
          {loading ? (
            <LoadingCards count={6} />
          ) : providers.length === 0 ? (
            <EmptyState
              title="No matching providers found"
              description="Try clearing your city or category filters to see all available providers."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setQ('');
                    setCategory('all');
                    setCity('');
                  }}
                >
                  Reset Filters
                </Button>
              }
            />
          ) : (
            <ExpandableBookingList items={providerCards} layout="grid" />
          )}
        </TabsContent>

        <TabsContent value="services">
          {loading ? (
            <LoadingCards count={6} />
          ) : services.length === 0 ? (
            <EmptyState
              title="No matching services found"
              description="Adjust your keyword, price, or duration filter to discover more services."
            />
          ) : (
            <ExpandableBookingList items={serviceCards} layout="grid" />
          )}
        </TabsContent>
      </Tabs>

      {/* Provider Onboarding CTA Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-[#1C050D] p-8 text-white shadow-calm hero-aurora-bg sm:p-10">
        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-lg space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FFC4C4]">
              For Local Businesses
            </p>
            <h2 className="font-serif text-2xl font-normal tracking-tight sm:text-3xl">
              Own a local studio or clinic in India?
            </h2>
            <p className="text-xs text-zinc-200 sm:text-sm">
              List your services on QueueLess and accept online bookings without losing control of your working hours.
            </p>
          </div>
          <Button variant="mint" asChild className="self-start sm:self-auto shrink-0">
            <Link href="/register?role=provider">
              Join as a provider
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-muted-foreground">Loading marketplace...</div>}>
      <ExploreInner />
    </Suspense>
  );
}
