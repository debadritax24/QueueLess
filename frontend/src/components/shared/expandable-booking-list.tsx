'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Calendar, Clock, MapPin, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useOutsideClick } from '@/hooks/use-outside-click';
import { apiRequest } from '@/lib/api';
import { formatCurrency, getTodayIsoInTimezone } from '@/lib/utils';
import type { AvailableSlot } from '@/types/api';

export interface ExpandableBookingItem {
  id: string;
  kind: 'service' | 'provider';
  title: string;
  subtitle: string;
  categoryLabel: string;
  description: string;
  priceLabel: string;
  durationLabel?: string;
  cityLabel: string;
  timezoneLabel: string;
  initials: string;
  href: string;
  providerId?: string;
  serviceId?: string;
  providerSlug: string;
  sampleSlots?: string[];
  servicesPreview?: Array<{
    id: string;
    name: string;
    duration_minutes: number;
    price_cents: number;
    currency: string;
  }>;
}

function formatTzShort(tz: string): string {
  return tz === 'Asia/Kolkata' ? 'IST' : tz;
}

export function ExpandableBookingList({
  items,
  layout = 'list',
  selectedId,
  onSelectServiceInPlace,
}: {
  items: ExpandableBookingItem[];
  layout?: 'list' | 'grid';
  selectedId?: string;
  onSelectServiceInPlace?: (serviceId: string, slotLocalStart?: string) => void;
}) {
  const [active, setActive] = useState<ExpandableBookingItem | null>(null);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [pickedSlot, setPickedSlot] = useState<string>('');
  const [liveServices, setLiveServices] = useState<ExpandableBookingItem['servicesPreview']>([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [today, setToday] = useState<string>(() => getTodayIsoInTimezone('Asia/Kolkata'));
  const ref = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const id = useId();

  const closeModal = useCallback(() => {
    setActive(null);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setActive(null);
      }
    }

    if (active) {
      lastFocusedRef.current = document.activeElement as HTMLElement | null;
      setToday(getTodayIsoInTimezone(active.timezoneLabel || 'Asia/Kolkata'));
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      requestAnimationFrame(() => closeButtonRef.current?.focus());
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      lastFocusedRef.current?.focus?.();
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active]);

  useOutsideClick(ref, closeModal);

  useEffect(() => {
    if (!active) {
      setSlots([]);
      setPickedSlot('');
      setLiveServices([]);
      setLoadingSlots(false);
      setLoadingServices(false);
      return;
    }

    const controller = new AbortController();
    let mounted = true;
    const activeDate = getTodayIsoInTimezone(active.timezoneLabel || 'Asia/Kolkata');
    const isMock = active.id.startsWith('mock-') || active.providerId?.startsWith('mock-');

    setLoadingSlots(false);
    setLoadingServices(false);

    if (active.kind === 'service' && active.providerId && active.serviceId) {
      if (isMock) {
        const sample = active.sampleSlots ?? ['09:30', '11:00', '14:30', '16:00'];
        setSlots(
          sample.map((t) => ({
            start_at: `${activeDate}T${t}:00+05:30`,
            end_at: `${activeDate}T${t}:00+05:30`,
            local_start: t,
            local_end: t,
          }))
        );
        setPickedSlot(sample[0] ?? '');
      } else {
        setLoadingSlots(true);
        apiRequest<{ slots: AvailableSlot[] }>(
          `/providers/${active.providerId}/slots?serviceId=${active.serviceId}&date=${activeDate}`,
          { signal: controller.signal }
        )
          .then((res) => {
            if (!mounted) return;
            setSlots(res.data.slots);
            setPickedSlot(res.data.slots[0]?.local_start ?? '');
          })
          .catch(() => {
            if (mounted && !controller.signal.aborted) setSlots([]);
          })
          .finally(() => {
            if (mounted) setLoadingSlots(false);
          });
      }
    }

    if (active.kind === 'provider') {
      if (active.servicesPreview && active.servicesPreview.length > 0) {
        setLiveServices(active.servicesPreview);
      } else if (!isMock) {
        setLoadingServices(true);
        apiRequest<{
          services: Array<{
            id: string;
            name: string;
            duration_minutes: number;
            price_cents: number;
            currency: string;
          }>;
        }>(`/providers/${active.providerSlug}`, { signal: controller.signal })
          .then((res) => {
            if (mounted) setLiveServices(res.data.services);
          })
          .catch(() => {
            if (mounted && !controller.signal.aborted) setLiveServices([]);
          })
          .finally(() => {
            if (mounted) setLoadingServices(false);
          });
      }
    }

    return () => {
      mounted = false;
      controller.abort();
      setLoadingSlots(false);
      setLoadingServices(false);
    };
  }, [active]);

  const buildBookingHref = (item: ExpandableBookingItem) => {
    if (item.kind === 'service' && item.serviceId) {
      const params = new URLSearchParams({ service: item.serviceId });
      if (pickedSlot) {
        params.set('date', today);
        params.set('slot', pickedSlot);
      }
      return `/providers/${item.providerSlug}?${params.toString()}`;
    }
    return item.href;
  };

  return (
    <>
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] h-full w-full bg-black/55 backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {active ? (
          <div className="fixed inset-0 z-[100] grid place-items-center p-4">
            <motion.div
              layoutId={`card-${active.kind}-${active.id}-${id}`}
              ref={ref}
              role="dialog"
              aria-modal="true"
              aria-label={active.title}
              className="relative flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-elevated"
            >
              {/* Header stage with subtle aurora gradient */}
              <motion.div
                layoutId={`media-${active.kind}-${active.id}-${id}`}
                className="relative flex items-end justify-between border-b border-border bg-[#1C050D] p-6 text-white hero-aurora-bg"
              >
                <div className="flex items-center gap-3.5 min-w-0 pr-10">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-sm font-semibold text-white backdrop-blur-md">
                    {active.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium capitalize text-zinc-100">
                        {active.categoryLabel}
                      </span>
                      <span className="text-xs text-zinc-300 inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {active.cityLabel}
                      </span>
                    </div>
                    <p className="truncate text-xs text-zinc-300">{active.subtitle}</p>
                  </div>
                </div>

                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeModal}
                  aria-label="Close card"
                  className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>

              {/* Scrollable Details & Live Slots */}
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <motion.h3
                      layoutId={`title-${active.kind}-${active.id}-${id}`}
                      className="font-serif text-2xl font-normal tracking-tight text-foreground"
                    >
                      {active.title}
                    </motion.h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {active.durationLabel && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-accent" />
                          {active.durationLabel}
                        </span>
                      )}
                      <span>Timezone: {active.timezoneLabel}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-flex rounded-full border border-border bg-surface-subtle px-3 py-1 text-sm font-semibold text-foreground">
                      {active.priceLabel}
                    </span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-muted-foreground">
                  {active.description}
                </p>

                {/* Live Slot Picker inside expanded Service card */}
                {active.kind === 'service' && (
                  <div className="space-y-2.5 rounded-2xl border border-border bg-surface-subtle p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <Calendar className="h-3.5 w-3.5 text-accent" />
                        Open slots today ({today})
                      </span>
                      <span className="text-muted-foreground">{active.timezoneLabel}</span>
                    </div>

                    {loadingSlots ? (
                      <p className="text-xs text-muted-foreground py-2">
                        Checking live availability...
                      </p>
                    ) : slots.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-1">
                        No slots left today—open the calendar to pick tomorrow or another date.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {slots.slice(0, 6).map((slot) => {
                          const selected = pickedSlot === slot.local_start;
                          return (
                            <button
                              key={slot.start_at}
                              type="button"
                              onClick={() => setPickedSlot(slot.local_start)}
                              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                                selected
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-card text-foreground hover:border-accent'
                              }`}
                            >
                              {slot.local_start}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Bookable Services list inside expanded Provider card */}
                {active.kind === 'provider' && (
                  <div className="space-y-2.5 rounded-2xl border border-border bg-surface-subtle p-4">
                    <p className="text-xs font-medium text-foreground">Available Services</p>
                    {loadingServices ? (
                      <p className="text-xs text-muted-foreground">Loading services...</p>
                    ) : !liveServices || liveServices.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Open this provider&apos;s page to browse available services and dates.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {liveServices.slice(0, 4).map((svc) => (
                          <Link
                            key={svc.id}
                            href={`/providers/${active.providerSlug}?service=${svc.id}`}
                            onClick={() => setActive(null)}
                            className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs transition-colors hover:border-accent"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="truncate font-medium text-foreground">{svc.name}</p>
                              <p className="text-muted-foreground">{svc.duration_minutes} mins</p>
                            </div>
                            <span className="font-semibold text-[#850E35] dark:text-[#EE6983] shrink-0">
                              {formatCurrency(svc.price_cents, svc.currency)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle px-6 py-4">
                <Button variant="ghost" size="sm" onClick={() => setActive(null)}>
                  Close
                </Button>

                {onSelectServiceInPlace && active.serviceId ? (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => {
                      onSelectServiceInPlace(active.serviceId!, pickedSlot || undefined);
                      setActive(null);
                    }}
                  >
                    {pickedSlot
                      ? `Select service (${pickedSlot} ${formatTzShort(active.timezoneLabel)})`
                      : 'Select this service'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button variant="default" size="sm" asChild>
                    <Link href={buildBookingHref(active)} onClick={() => setActive(null)}>
                      {active.kind === 'service'
                        ? pickedSlot
                          ? `Book ${pickedSlot} ${formatTzShort(active.timezoneLabel)}`
                          : 'Choose Date & Book'
                        : 'View Schedule & Book'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                )}
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Card Grid or List */}
      <div
        className={
          layout === 'grid'
            ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
            : 'mx-auto w-full max-w-3xl divide-y divide-border rounded-2xl border border-border bg-card overflow-hidden'
        }
      >
        {items.map((item) => {
          const isSelected = Boolean(selectedId && item.id === selectedId);
          return layout === 'grid' ? (
            <motion.button
              type="button"
              layoutId={`card-${item.kind}-${item.id}-${id}`}
              key={`${item.kind}-${item.id}`}
              onClick={() => setActive(item)}
              className={`group flex w-full flex-col justify-between rounded-2xl border p-5 text-left shadow-calm transition-all hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isSelected
                  ? 'border-accent bg-accent/10 ring-1 ring-accent'
                  : 'border-border bg-card hover:border-foreground/30'
              }`}
            >
              <div className="space-y-3.5">
                <motion.div
                  layoutId={`media-${item.kind}-${item.id}-${id}`}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-foreground">
                      {item.initials}
                    </span>
                    <Badge variant="sage" className="capitalize">
                      {item.categoryLabel}
                    </Badge>
                  </div>
                  <span className="text-sm font-semibold text-foreground">{item.priceLabel}</span>
                </motion.div>

                <div className="space-y-1">
                  <motion.h3
                    layoutId={`title-${item.kind}-${item.id}-${id}`}
                    className="text-base font-semibold text-foreground group-hover:text-accent transition-colors"
                  >
                    {item.title}
                  </motion.h3>
                  <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                </div>

                <motion.p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </motion.p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border pt-3.5 text-xs">
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  {item.durationLabel ? (
                    <>
                      <Clock className="h-3.5 w-3.5 text-accent" />
                      {item.durationLabel}
                    </>
                  ) : (
                    <>
                      <MapPin className="h-3.5 w-3.5 text-accent" />
                      {item.cityLabel}
                    </>
                  )}
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-foreground group-hover:bg-primary group-hover:text-primary-foreground'
                  }`}
                >
                  {isSelected ? 'Selected' : 'View & Book'}
                </span>
              </div>
            </motion.button>
          ) : (
            <motion.button
              type="button"
              layoutId={`card-${item.kind}-${item.id}-${id}`}
              key={`${item.kind}-${item.id}`}
              onClick={() => setActive(item)}
              className={`group flex w-full flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 text-left sm:px-6 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isSelected ? 'bg-accent/10' : 'hover:bg-surface-subtle'
              }`}
            >
              <div className="flex items-center gap-4 min-w-0">
                <motion.div
                  layoutId={`media-${item.kind}-${item.id}-${id}`}
                  className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-foreground"
                >
                  {item.initials}
                </motion.div>

                <div className="min-w-0 space-y-0.5">
                  <motion.h3
                    layoutId={`title-${item.kind}-${item.id}-${id}`}
                    className="truncate text-sm sm:text-base font-semibold text-foreground group-hover:text-accent transition-colors"
                  >
                    {item.title}
                  </motion.h3>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.subtitle} &middot; {item.durationLabel ?? item.cityLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <span className="text-sm font-semibold text-foreground">{item.priceLabel}</span>
                <span
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-foreground group-hover:bg-primary group-hover:text-primary-foreground'
                  }`}
                >
                  {isSelected ? 'Selected' : 'View & Book'}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </>
  );
}
