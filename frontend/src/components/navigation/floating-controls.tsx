'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUp, Search } from 'lucide-react';
import { DiscoverySearchBar } from '@/components/shared/search-bar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function FloatingControls() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 420);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  return (
    <>
      <div className="fixed bottom-5 right-5 z-40 flex items-center gap-2">
        {showTop && (
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Scroll back to top"
            title="Back to top"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-calm backdrop-blur-md transition-all hover:scale-105 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Quick search services"
          title="Quick search services"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-calm backdrop-blur-md transition-all hover:scale-105 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Search className="h-3.5 w-3.5" />
        </button>
      </div>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Quick Service Discovery</DialogTitle>
            <DialogDescription>
              Search clinics, salons, tutors, and repair centers across Indian cities on QueueLess.
            </DialogDescription>
          </DialogHeader>
          <DiscoverySearchBar onSearchSuccess={() => setSearchOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
