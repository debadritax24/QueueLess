'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Clock, MapPin, Search } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/state-panels';
import type { ServiceItem, ServiceProvider } from '@/types/api';

function ExploreInner() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'providers' | 'services'>('providers');
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all');
  const [city, setCity] = useState('');
  const [sort, setSort] = useState('default');
  const [maxDuration, setMaxDuration] = useState('');

  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch marketplace data.');
    } finally {
      setLoading(false);
    }
  }, [q, category, city, maxDuration, sort]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Discover Providers &amp; Services</h1>
        <p className="text-sm text-muted-foreground">
          Filter approved providers by business category, city, duration, and price.
        </p>
      </div>

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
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
              <SelectItem value="clinic">Clinic</SelectItem>
              <SelectItem value="salon">Salon</SelectItem>
              <SelectItem value="tutor">Tutor</SelectItem>
              <SelectItem value="repair">Repair</SelectItem>
              <SelectItem value="consulting">Consulting</SelectItem>
              <SelectItem value="fitness">Fitness</SelectItem>
              <SelectItem value="other">Other</SelectItem>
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
              <span className="text-xs text-muted-foreground">Max duration (min):</span>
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

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onRetry={loadData} />
          </div>
        )}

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
                <Card key={p.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="capitalize">
                        {p.category}
                      </Badge>
                      {p.min_price_cents !== null && p.min_price_cents !== undefined && (
                        <span className="text-xs text-muted-foreground">
                          From {formatCurrency(p.min_price_cents)}
                        </span>
                      )}
                    </div>
                    <CardTitle className="pt-2">{p.business_name}</CardTitle>
                    <CardDescription className="line-clamp-2">
                      {p.description || 'Verified business accepting online bookings.'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{p.city || 'Remote / Local'}</span>
                      <span>•</span>
                      <span>{p.active_service_count ?? 0} active services</span>
                    </div>
                    <Button asChild className="w-full">
                      <Link href={`/providers/${p.slug}`}>View Profile &amp; Book</Link>
                    </Button>
                  </CardContent>
                </Card>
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
                <Card key={s.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">{s.category}</Badge>
                      <span className="font-semibold text-sm">
                        {formatCurrency(s.price_cents, s.currency)}
                      </span>
                    </div>
                    <CardTitle className="pt-2">{s.name}</CardTitle>
                    <CardDescription>
                      {s.provider?.business_name} • {s.provider?.city || 'Local'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{s.duration_minutes} minutes</span>
                    </div>
                    <Button asChild className="w-full">
                      <Link href={`/providers/${s.provider?.slug ?? s.provider_id}?service=${s.id}`}>
                        Select Slot
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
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
