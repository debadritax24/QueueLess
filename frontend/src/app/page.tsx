'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Scissors,
  GraduationCap,
  Wrench,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { LoadingCards } from '@/components/state-panels';
import type { ServiceProvider } from '@/types/api';

const CATEGORIES = [
  { key: 'clinic', label: 'Clinics & Care', icon: Stethoscope },
  { key: 'salon', label: 'Salons & Grooming', icon: Scissors },
  { key: 'tutor', label: 'Tutors & Mentors', icon: GraduationCap },
  { key: 'repair', label: 'Repair Centers', icon: Wrench },
];

export default function HomePage() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<ServiceProvider[]>('/providers?limit=6')
      .then((res) => {
        if (active) setProviders(res.data);
      })
      .catch(() => {
        if (active) setProviders([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    router.push(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <div className="space-y-16 pb-16">
      <section className="border-b bg-gradient-to-b from-blue-50/70 to-background py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 text-center space-y-6">
          <Badge variant="info" className="px-3 py-1">
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            Real-Time Slot Availability • Zero Double Bookings
          </Badge>

          <h1 className="mx-auto max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            Book trusted local services without phone tag or scheduling conflicts.
          </h1>
          <p className="mx-auto max-w-2xl text-base text-muted-foreground sm:text-lg">
            QueueLess connects customers with clinics, salons, tutors, and repair studios using live
            calendar slots, atomic conflict prevention, and instant status tracking.
          </p>

          <form
            onSubmit={handleSearch}
            className="mx-auto flex max-w-xl flex-col sm:flex-row gap-2 pt-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search clinics, haircuts, math tutors, repair..."
                className="pl-9 h-11 bg-white"
              />
            </div>
            <Button type="submit" size="lg" className="h-11">
              Find Slots
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.key}
                  href={`/explore?category=${cat.key}`}
                  className="inline-flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-medium shadow-xs hover:border-primary/50 hover:bg-accent transition-colors"
                >
                  <Icon className="h-4 w-4 text-primary" />
                  {cat.label}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Featured Service Providers</h2>
            <p className="text-sm text-muted-foreground">
              Verified businesses with live availability and instant booking tracking.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/explore">
              View All Providers <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        {loading ? (
          <LoadingCards count={3} />
        ) : providers.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-10 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                No approved providers are live yet. Start the backend and seed demo providers, or
                register a provider account to publish your business.
              </p>
              <div className="flex justify-center gap-3">
                <Button asChild variant="outline">
                  <Link href="/explore">Open Marketplace</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">Register as Provider</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((p) => (
              <Card key={p.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {p.category}
                    </Badge>
                    {p.min_price_cents !== null && p.min_price_cents !== undefined && (
                      <span className="text-xs font-medium text-muted-foreground">
                        From {formatCurrency(p.min_price_cents)}
                      </span>
                    )}
                  </div>
                  <CardTitle className="pt-2">{p.business_name}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {p.description || 'Verified service provider on QueueLess.'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{p.city || 'Online / Local'}</span>
                    <span>•</span>
                    <span>{p.active_service_count ?? 0} services</span>
                  </div>
                  <Button asChild className="w-full">
                    <Link href={`/providers/${p.slug}`}>Check Available Slots</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CalendarClock className="h-7 w-7 text-primary mb-2" />
              <CardTitle>Live Slot Calculation</CardTitle>
              <CardDescription>
                Respects provider working hours, holiday closures, service durations, and cleanup buffers.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <ShieldCheck className="h-7 w-7 text-primary mb-2" />
              <CardTitle>Atomic Double-Book Lock</CardTitle>
              <CardDescription>
                PostgreSQL exclusion constraints guarantee two customers never reserve the same slot.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CheckCircle2 className="h-7 w-7 text-primary mb-2" />
              <CardTitle>Instant Slot Release</CardTitle>
              <CardDescription>
                Cancelled or rejected appointments automatically reopen capacity for other customers.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>
    </div>
  );
}
