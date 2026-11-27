'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Clock, MapPin, RotateCw, Search } from 'lucide-react';
import FlipCard from '@/components/react-bits/FlipCard';
import ScrollExpand from '@/components/react-bits/ScrollExpand';
import { EmptyState, LoadingCards } from '@/components/state-panels';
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
import { apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { ServiceItem, ServiceProvider } from '@/types/api';

function ExploreInner() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'providers' | 'services'>('providers');
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all');
  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [sort, setSort] = useState('default');
  const [maxDuration, setMaxDuration] = useState('');

  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [usingDemoData, setUsingDemoData] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const pParams = new URLSearchParams();
      if (q.trim()) pParams.set('q', q.trim());
      if (category !== 'all') pParams.set('category', category);
      if (city.trim()) pParams.set('city', city.trim());

      const sParams = new URLSearchParams();
      if (q.trim()) sParams.set('q', q.trim());
      if (category !== 'all') sParams.set('category', category);
      if (city.trim()) sParams.set('city', city.trim());
      if (maxDuration) sParams.set('maxDuration', maxDuration);
      if (sort !== 'default') sParams.set('sort', sort);

      const [provRes, svcRes] = await Promise.all([
        apiRequest<ServiceProvider[]>(`/providers?${pParams.toString()}`),
        apiRequest<ServiceItem[]>(`/services?${sParams.toString()}`),
      ]);
      setProviders(provRes.data);
      setServices(svcRes.data);
      setUsingDemoData(false);
    } catch {
      const qLower = q.trim().toLowerCase();
      const cityLower = city.trim().toLowerCase();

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
        timezone: 'America/New_York',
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
            timezone: 'America/New_York',
          },
        }))
      );

      if (maxDuration) {
        mappedServices = mappedServices.filter((s) => s.duration_minutes <= Number(maxDuration));
      }
      if (sort === 'price_asc') mappedServices.sort((a, b) => a.price_cents - b.price_cents);
      if (sort === 'price_desc') mappedServices.sort((a, b) => b.price_cents - a.price_cents);
      if (sort === 'duration_asc')
        mappedServices.sort((a, b) => a.duration_minutes - b.duration_minutes);

      setProviders(mappedProviders);
      setServices(mappedServices);
      setUsingDemoData(true);
    } finally {
      setLoading(false);
    }
  }, [q, category, city, maxDuration, sort]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1.5">
          <p className="type-label">Marketplace</p>
          <h1 className="type-page-heading">Discover Providers &amp; Services</h1>
          <p className="type-small">
            Filter verified providers by category, city, duration, and transparent starting price.
            Flip any card for quick actions.
          </p>
        </div>
        {usingDemoData && (
          <Badge variant="sage" className="self-start sm:self-auto">
            Sample showcase data (backend offline)
          </Badge>
        )}
      </div>

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#737D76]" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search provider or service..."
              className="pl-9"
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
            placeholder="City (e.g. Austin)"
          />
          <Select value={sort} onValueChange={setSort}>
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

          {tab === 'services' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#737D76]">Max duration (min):</span>
              <Input
                type="number"
                value={maxDuration}
                onChange={(e) => setMaxDuration(e.target.value)}
                placeholder="e.g. 60"
                className="w-24 h-8"
              />
            </div>
          )}
        </div>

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
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {providers.map((p) => (
                <FlipCard
                  key={p.id}
                  fullWidth
                  height={252}
                  radius={16}
                  background="#FFFFFF"
                  color="#19231D"
                  shadowColor="#19231D"
                  shadowOpacity={0.07}
                  tiltMax={6}
                  glareOpacity={0.09}
                  ariaLabel={`${p.business_name} provider card. Flip to view profile link.`}
                  front={
                    <div className="flex h-full flex-col justify-between p-6">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Badge variant="sage" className="capitalize">
                            {p.category}
                          </Badge>
                          {p.min_price_cents !== null && p.min_price_cents !== undefined && (
                            <span className="text-xs font-medium text-[#19231D]">
                              From {formatCurrency(p.min_price_cents)}
                            </span>
                          )}
                        </div>
                        <h2 className="text-base font-semibold text-[#19231D]">{p.business_name}</h2>
                        <p className="text-sm text-[#737D76] line-clamp-2">
                          {p.description || 'Verified business accepting online bookings.'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#E7EAE6] pt-3 text-xs text-[#737D76]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {p.city || 'Remote / Local'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <RotateCw className="h-3 w-3" />
                          {p.active_service_count ?? 0} services
                        </span>
                      </div>
                    </div>
                  }
                  back={
                    <div className="flex h-full flex-col justify-between bg-[#EEF1ED]/70 p-6">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#234B38]">
                          Ready for booking
                        </p>
                        <h3 className="text-base font-semibold text-[#19231D]">{p.business_name}</h3>
                        <p className="text-xs text-[#737D76]">
                          Check live available slots in {p.timezone} and book conflict-free.
                        </p>
                      </div>
                      <Button asChild className="w-full">
                        <Link href={`/providers/${p.slug}`}>
                          View Profile &amp; Book
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  }
                />
              ))}
            </div>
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
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((s) => (
                <FlipCard
                  key={s.id}
                  fullWidth
                  height={232}
                  radius={16}
                  background="#FFFFFF"
                  color="#19231D"
                  shadowColor="#19231D"
                  shadowOpacity={0.07}
                  tiltMax={6}
                  glareOpacity={0.09}
                  ariaLabel={`${s.name} service card. Flip to select a slot.`}
                  front={
                    <div className="flex h-full flex-col justify-between p-6">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline">{s.category}</Badge>
                          <span className="font-semibold text-sm text-[#234B38]">
                            {formatCurrency(s.price_cents, s.currency)}
                          </span>
                        </div>
                        <h2 className="text-base font-semibold text-[#19231D]">{s.name}</h2>
                        <p className="text-xs text-[#737D76]">
                          {s.provider?.business_name} • {s.provider?.city || 'Local'}
                        </p>
                      </div>
                      <div className="flex items-center justify-between border-t border-[#E7EAE6] pt-3 text-xs text-[#737D76]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {s.duration_minutes} minutes
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <RotateCw className="h-3 w-3" />
                          Flip
                        </span>
                      </div>
                    </div>
                  }
                  back={
                    <div className="flex h-full flex-col justify-between bg-[#234B38] p-6 text-white">
                      <div className="space-y-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#DDE8DF]">
                          {s.provider?.business_name}
                        </span>
                        <p className="text-sm leading-relaxed text-[#DDE8DF] line-clamp-3">
                          {s.description || 'Reserve a dedicated open time slot online.'}
                        </p>
                      </div>
                      <Button
                        asChild
                        className="w-full bg-white text-[#193B2A] hover:bg-[#DDE8DF]"
                      >
                        <Link href={`/providers/${s.provider?.slug ?? s.provider_id}?service=${s.id}`}>
                          Select Slot
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Compact container-mode ScrollExpand for business onboarding */}
      <div className="overflow-hidden rounded-2xl border border-[#E7EAE6] bg-white h-[320px]">
        <ScrollExpand
          src="/images/queueless-about-stage.svg"
          alt="QueueLess provider calendar stage"
          title="Own a local studio?"
          scrollHint="Scroll inside frame"
          startWidth={62}
          startHeight={72}
          startRadius={18}
          endRadius={0}
          mediaZoom={1.25}
          scrollDistance={0.9}
          holdDistance={0.25}
          overlayScrim={0.55}
        >
          <div className="space-y-3 text-white max-w-lg">
            <h2 className="font-display text-2xl sm:text-3xl font-medium">
              List your services on QueueLess.
            </h2>
            <p className="text-xs sm:text-sm text-[#DDE8DF]">
              Accept online bookings without losing control of your working hours.
            </p>
            <Button className="bg-white text-[#193B2A] hover:bg-[#DDE8DF]" asChild>
              <Link href="/register?role=provider">Join as a provider</Link>
            </Button>
          </div>
        </ScrollExpand>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[#737D76]">Loading marketplace...</div>}>
      <ExploreInner />
    </Suspense>
  );
}
