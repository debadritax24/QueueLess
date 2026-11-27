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
}

export function DiscoverySearchBar({
  defaultQuery = '',
  defaultLocation = '',
  className,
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
    router.push(`/explore?${params.toString()}`);
  };

  return (
    <div className={cn('space-y-2', className)}>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-[#E7EAE6] bg-white p-2 shadow-calm"
        role="search"
        aria-label="Discover services and providers"
      >
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737D76]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Service or provider (e.g. dental, haircut, tutor)"
            aria-label="Service or business name"
            className="h-10 w-full rounded-lg bg-transparent pl-9 pr-3 text-sm text-[#19231D] placeholder:text-[#737D76] focus:outline-none focus:ring-2 focus:ring-[#234B38]/20"
          />
        </div>

        <div className="hidden sm:block h-6 w-px bg-[#E7EAE6]" aria-hidden="true" />

        <div className="relative sm:w-44">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737D76]" />
          <input
            type="text"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="City or area"
            aria-label="Location"
            className="h-10 w-full rounded-lg bg-transparent pl-9 pr-3 text-sm text-[#19231D] placeholder:text-[#737D76] focus:outline-none focus:ring-2 focus:ring-[#234B38]/20"
          />
        </div>

        <Button type="submit" className="h-10 px-5 shrink-0">
          Search
        </Button>
      </form>

      {errorMsg && (
        <p role="alert" className="text-xs text-rose-700 pl-1">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
