'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { serviceSearchSchema } from '@/lib/validations/search';
import { cn } from '@/lib/utils';

interface DiscoverySearchBarProps {
  defaultQuery?: string;
  defaultLocation?: string;
  className?: string;
  onSearchSuccess?: () => void;
}

export function DiscoverySearchBar({
  defaultQuery = '',
  defaultLocation = '',
  className,
  onSearchSuccess,
}: DiscoverySearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(defaultQuery);
  const [location, setLocation] = useState(defaultLocation);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = serviceSearchSchema.safeParse({ query, location });
    if (!result.success) {
      setErrorMsg(result.error.issues[0]?.message ?? 'Please check your search inputs.');
      return;
    }

    setErrorMsg(null);
    const params = new URLSearchParams();
    if (result.data.query) params.set('q', result.data.query);
    if (result.data.location) params.set('city', result.data.location);
    onSearchSuccess?.();
    router.push(`/explore?${params.toString()}`);
  };

  return (
    <div className={cn('space-y-2', className)}>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border border-border bg-card p-1.5 shadow-calm"
        role="search"
        aria-label="Discover services and providers"
      >
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Service or provider (e.g. dental, salon, tutor)"
            aria-label="Service or business name"
            className="h-10 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/25"
          />
        </div>

        <div className="hidden sm:block h-6 w-px bg-border" aria-hidden="true" />

        <div className="relative sm:w-52">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="City (e.g. Bengaluru, Mumbai)"
            aria-label="Location"
            className="h-10 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/25"
          />
        </div>

        <Button type="submit" variant="default" className="h-10 px-5 shrink-0">
          Find slots
        </Button>
      </form>

      {errorMsg && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400 pl-2">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
