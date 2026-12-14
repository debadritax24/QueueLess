'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Calendar, Flag, Globe, MapPin, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { AppointmentCalendar } from '@/components/shared/appointment-calendar';
import { useAuth } from '@/components/auth/auth-provider';
import {
  ExpandableBookingList,
  type ExpandableBookingItem,
} from '@/components/shared/expandable-booking-list';
import { EmptyState, ErrorBanner } from '@/components/shared/state-panels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { MOCK_FEATURED_PROVIDERS } from '@/data/mock-providers';
import { ApiClientError, apiRequest } from '@/lib/api';
import { DAY_NAMES, formatCurrency, getTodayIsoInTimezone } from '@/lib/utils';
import type {
  AvailabilityWindow,
  AvailableSlot,
  ServiceItem,
  ServiceProvider,
} from '@/types/api';

export default function ProviderBookingPage() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { profile, openSignInModal } = useAuth();

  const [provider, setProvider] = useState<ServiceProvider | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [availability, setAvailability] = useState<AvailabilityWindow[]>([]);
  const [previewReason, setPreviewReason] = useState<'not_seeded' | 'backend_unreachable' | null>(null);
  const isOfflinePreview = previewReason !== null;
  const [loadingPage, setLoadingPage] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const queryServiceParam = searchParams.get('service');
  const queryServiceRef = useRef<string | null>(queryServiceParam);
  queryServiceRef.current = queryServiceParam;
  const queryDateParam = searchParams.get('date');
  const validQueryDate =
    queryDateParam && /^\d{4}-\d{2}-\d{2}$/.test(queryDateParam) ? queryDateParam : null;
  const preselectedSlotRef = useRef<string | null>(searchParams.get('slot'));

  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(
    validQueryDate ?? getTodayIsoInTimezone('Asia/Kolkata')
  );
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [customerNotes, setCustomerNotes] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('other');
  const [reportDesc, setReportDesc] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoadingPage(true);
    setPageError(null);
    setSlots([]);
    setSelectedSlot(null);
    setCustomerNotes('');

    apiRequest<{
      provider: ServiceProvider;
      services: ServiceItem[];
      availability: AvailabilityWindow[];
    }>(`/providers/${slug}`, { auth: true, signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setProvider(res.data.provider);
        setServices(res.data.services);
        setAvailability(res.data.availability);
        setPreviewReason(null);
        if (!validQueryDate) {
          setSelectedDate(getTodayIsoInTimezone(res.data.provider.timezone || 'Asia/Kolkata'));
        }
        const querySvc = queryServiceRef.current;
        const initialSvc =
          res.data.services.find((s) => s.id === querySvc)?.id ?? res.data.services[0]?.id ?? '';
        setSelectedServiceId(initialSvc);
      })
      .catch((err) => {
        if (!active || controller.signal.aborted) return;
        const mockMatch = MOCK_FEATURED_PROVIDERS.find((m) => m.slug === slug || m.id === slug);
        if (mockMatch) {
          setProvider({
            id: mockMatch.id,
            user_id: mockMatch.id,
            business_name: mockMatch.business_name,
            slug: mockMatch.slug,
            category: mockMatch.category,
            description: mockMatch.description,
            address: 'India Showcase Studio',
            city: mockMatch.city,
            phone: null,
            timezone: 'Asia/Kolkata',
            approval_status: 'approved',
            auto_confirm_bookings: false,
            status_reason: null,
          });
          setServices(
            mockMatch.services.map((s) => ({
              id: s.id,
              provider_id: mockMatch.id,
              name: s.name,
              description: s.description,
              category: mockMatch.category_label,
              duration_minutes: s.duration_minutes,
              buffer_minutes: 0,
              price_cents: s.price_cents,
              currency: mockMatch.currency,
              is_active: true,
            }))
          );
          setAvailability([1, 2, 3, 4, 5].map((d) => ({
            day_of_week: d,
            start_time: '09:00',
            end_time: '17:00',
            is_available: true,
          })));
          const isNotFound = err instanceof ApiClientError && err.status === 404;
          setPreviewReason(isNotFound ? 'not_seeded' : 'backend_unreachable');
          const querySvc = queryServiceRef.current;
          setSelectedServiceId(
            mockMatch.services.find((s) => s.id === querySvc)?.id ?? mockMatch.services[0]?.id ?? ''
          );
        } else {
          setPageError(err instanceof Error ? err.message : 'Provider not found');
        }
      })
      .finally(() => {
        if (active) setLoadingPage(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [slug, validQueryDate]);

  const loadSlots = useCallback(
    async (signal?: AbortSignal) => {
      if (!provider || !selectedServiceId || !selectedDate) return;
      if (isOfflinePreview) {
        const mockMatch = MOCK_FEATURED_PROVIDERS.find((m) => m.id === provider.id);
        const previewTimes = mockMatch?.sample_slots ?? ['09:30', '11:00', '14:30', '16:00'];
        const durationMins =
          services.find((s) => s.id === selectedServiceId)?.duration_minutes ?? 30;
        const mappedSlots = previewTimes.map((t) => {
          const [hh, mm] = t.split(':').map(Number);
          const total = (hh ?? 9) * 60 + (mm ?? 0) + durationMins;
          const endHh = String(Math.floor(total / 60) % 24).padStart(2, '0');
          const endMm = String(total % 60).padStart(2, '0');
          const localEnd = `${endHh}:${endMm}`;
          return {
            start_at: `${selectedDate}T${t}:00+05:30`,
            end_at: `${selectedDate}T${localEnd}:00+05:30`,
            local_start: t,
            local_end: localEnd,
          };
        });
        setSlots(mappedSlots);
        if (preselectedSlotRef.current) {
          const match = mappedSlots.find((s) => s.local_start === preselectedSlotRef.current);
          if (match) setSelectedSlot(match);
          preselectedSlotRef.current = null;
        }
        return;
      }

      setLoadingSlots(true);
      setSlotsError(null);
      setSelectedSlot(null);
      try {
        const res = await apiRequest<{ slots: AvailableSlot[] }>(
          `/providers/${provider.id}/slots?serviceId=${selectedServiceId}&date=${selectedDate}`,
          { signal }
        );
        if (signal?.aborted) return;
        setSlots(res.data.slots);
        if (preselectedSlotRef.current) {
          const match = res.data.slots.find((s) => s.local_start === preselectedSlotRef.current);
          if (match) setSelectedSlot(match);
          preselectedSlotRef.current = null;
        }
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        setSlotsError(err instanceof Error ? err.message : 'Could not fetch available slots');
        setSlots([]);
      } finally {
        if (!signal?.aborted) setLoadingSlots(false);
      }
    },
    [provider, selectedServiceId, selectedDate, isOfflinePreview, services]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadSlots(controller.signal);
    return () => controller.abort();
  }, [loadSlots]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const expandableServiceItems = useMemo<ExpandableBookingItem[]>(() => {
    if (!provider) return [];
    const initials =
      provider.business_name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('') || 'QL';
    const mockMatch = MOCK_FEATURED_PROVIDERS.find(
      (m) => m.id === provider.id || m.slug === provider.slug
    );
    return services.map((svc) => ({
      id: svc.id,
      kind: 'service',
      title: svc.name,
      subtitle: `${provider.business_name}${provider.city ? ` • ${provider.city}` : ''}`,
      categoryLabel: svc.category,
      description:
        svc.description ||
        'Select this service to inspect real-time available IST slots and book conflict-free.',
      priceLabel: formatCurrency(svc.price_cents, svc.currency),
      durationLabel: `${svc.duration_minutes} mins${
        svc.buffer_minutes ? ` (+${svc.buffer_minutes}m buffer)` : ''
      }`,
      cityLabel: provider.city || 'India',
      timezoneLabel: provider.timezone,
      initials,
      href: `/providers/${provider.slug}?service=${svc.id}`,
      providerId: provider.id,
      serviceId: svc.id,
      providerSlug: provider.slug,
      sampleSlots: mockMatch?.sample_slots,
    }));
  }, [provider, services]);

  const handleBook = async () => {
    if (!provider || !selectedService || !selectedSlot) return;
    if (isOfflinePreview) {
      toast.info(
        previewReason === 'not_seeded'
          ? 'This is a showcase preview studio. Select a live provider from Explore or register as a provider to accept bookings.'
          : 'Booking service is temporarily unreachable. Please try again in a moment.'
      );
      return;
    }
    if (!profile) {
      openSignInModal(`/providers/${provider.slug}?service=${selectedService.id}`);
      return;
    }
    if (profile.role !== 'customer') {
      toast.error('Only customer accounts can book appointments.');
      return;
    }

    setBookingSubmitting(true);
    try {
      const res = await apiRequest<{ id: string; status: string }>('/appointments', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          provider_id: provider.id,
          service_id: selectedService.id,
          start_at: selectedSlot.start_at,
          customer_notes: customerNotes.trim() || null,
        }),
      });
      toast.success(
        res.data.status === 'confirmed'
          ? 'Appointment confirmed!'
          : 'Appointment request submitted (awaiting provider confirmation).'
      );
      router.push('/dashboard/appointments');
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'SLOT_CONFLICT') {
        toast.error('That slot was just booked by someone else. Refreshing open times...');
        await loadSlots();
      } else {
        toast.error(err instanceof Error ? err.message : 'Booking failed');
      }
    } finally {
      setBookingSubmitting(false);
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider || isOfflinePreview || reportSubmitting) return;
    const trimmedDesc = reportDesc.trim();
    if (trimmedDesc.length < 10) {
      toast.error('Please enter at least 10 characters describing the issue.');
      return;
    }
    setReportSubmitting(true);
    try {
      await apiRequest('/reports', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          target_type: 'provider',
          target_provider_id: provider.id,
          reason_category: reportReason,
          description: trimmedDesc,
        }),
      });
      toast.success('Report submitted to administrators.');
      setReportOpen(false);
      setReportDesc('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit report');
    } finally {
      setReportSubmitting(false);
    }
  };

  if (loadingPage) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-6">
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (pageError || !provider) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ErrorBanner message={pageError ?? 'Provider unavailable'} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      {isOfflinePreview && (
        <div className="rounded-xl border border-[#FFC4C4] bg-[#FFF5E4] px-4 py-3 text-xs text-[#850E35] dark:border-[#850E35]/70 dark:bg-[#850E35]/20 dark:text-[#FFC4C4]">
          <strong>Offline showcase preview:</strong> You are viewing sample provider data. Start the
          Express backend &amp; Supabase project to enable live reservations.
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-6 md:flex-row md:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="sage" className="capitalize">
                {provider.category}
              </Badge>
              <Badge variant="outline">
                {provider.auto_confirm_bookings ? 'Instant Confirmation' : 'Provider Approval'}
              </Badge>
            </div>
            <h1 className="font-serif text-2xl font-normal tracking-tight text-foreground sm:text-3xl">
              {provider.business_name}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {provider.description || 'Quality services scheduled cleanly on QueueLess.'}
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-muted-foreground">
              {provider.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {provider.address}
                  {provider.city ? `, ${provider.city}` : ''}
                </span>
              )}
              {provider.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {provider.phone}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Globe className="h-3.5 w-3.5" /> Times shown in {provider.timezone}
              </span>
            </div>
          </div>

          {profile && !isOfflinePreview && (
            <Button variant="outline" size="sm" onClick={() => setReportOpen(true)}>
              <Flag className="h-3.5 w-3.5" /> Report Provider
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-semibold text-foreground">1. Select a Service</h2>
              <span className="text-xs text-muted-foreground">
                Click any card to view details &amp; select
              </span>
            </div>
            {services.length === 0 ? (
              <EmptyState
                title="No active services"
                description="This provider has not published bookable services yet."
              />
            ) : (
              <ExpandableBookingList
                items={expandableServiceItems}
                layout="list"
                selectedId={selectedServiceId}
                onSelectServiceInPlace={(svcId, slotLocalStart) => {
                  const isSwitchingService = svcId !== selectedServiceId;
                  setSelectedServiceId(svcId);
                  if (slotLocalStart) {
                    const today = getTodayIsoInTimezone(provider.timezone || 'Asia/Kolkata');
                    if (isSwitchingService || selectedDate !== today) {
                      preselectedSlotRef.current = slotLocalStart;
                      if (selectedDate !== today) {
                        setSelectedDate(today);
                      }
                    } else {
                      const match = slots.find((s) => s.local_start === slotLocalStart);
                      if (match) setSelectedSlot(match);
                      else preselectedSlotRef.current = slotLocalStart;
                    }
                  }
                }}
              />
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold text-foreground">2. Choose Date &amp; Available Slot</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <AppointmentCalendar
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                disablePast
                timeZone={provider.timezone}
              />

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Calendar className="h-4 w-4 text-accent" />
                    Open Times ({selectedDate})
                  </CardTitle>
                  <CardDescription>
                    Provider timezone: {provider.timezone}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingSlots ? (
                    <div className="grid grid-cols-3 gap-2">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <Skeleton key={i} className="h-9 w-full" />
                      ))}
                    </div>
                  ) : slotsError ? (
                    <ErrorBanner message={slotsError} onRetry={loadSlots} />
                  ) : slots.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      No open slots on this date. Try selecting another day on the calendar.
                    </p>
                  ) : (
                    <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                      {slots.map((slot) => {
                        const isPicked = selectedSlot?.start_at === slot.start_at;
                        return (
                          <Button
                            key={slot.start_at}
                            type="button"
                            size="sm"
                            variant={isPicked ? 'default' : 'outline'}
                            onClick={() => setSelectedSlot(slot)}
                          >
                            {slot.local_start}
                          </Button>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>3. Booking Summary</CardTitle>
              <CardDescription>
                Review details before confirming your slot.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedService ? (
                <div className="space-y-1 rounded-xl border border-border bg-surface-subtle p-3 text-sm">
                  <div className="font-semibold text-foreground">{selectedService.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {selectedService.duration_minutes} mins •{' '}
                    {formatCurrency(selectedService.price_cents, selectedService.currency)}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Select a service to begin.</p>
              )}

              {selectedSlot ? (
                <div className="rounded-xl border border-[#FFC4C4] bg-[#FFF5E4] p-3 text-sm dark:border-[#850E35]/70 dark:bg-[#850E35]/25">
                  <div className="font-medium text-[#850E35] dark:text-[#FFF5E4]">
                    {selectedDate} • {selectedSlot.local_start}
                  </div>
                  <div className="text-xs text-[#850E35]/80 dark:text-[#FFC4C4]">
                    {provider.timezone}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Pick an open time slot to continue.</p>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="notes">Notes for Provider (Optional)</Label>
                <Textarea
                  id="notes"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Any helpful context or preparation notes..."
                />
              </div>

              {isOfflinePreview ? (
                <Button
                  variant="mint"
                  className="w-full"
                  disabled={!selectedService || !selectedSlot}
                  onClick={handleBook}
                >
                  {previewReason === 'not_seeded'
                    ? 'Showcase Preview (Not Yet Live)'
                    : 'Booking Service Unavailable (Preview)'}
                </Button>
              ) : profile ? (
                <Button
                  variant="mint"
                  className="w-full"
                  disabled={!selectedService || !selectedSlot || bookingSubmitting}
                  onClick={handleBook}
                >
                  {bookingSubmitting ? 'Reserving Slot...' : 'Confirm Booking'}
                </Button>
              ) : (
                <Button variant="mint" className="w-full" asChild>
                  <Link
                    href={`/login?redirect=${encodeURIComponent(
                      (() => {
                        const params = new URLSearchParams();
                        if (selectedService) params.set('service', selectedService.id);
                        if (selectedDate) params.set('date', selectedDate);
                        if (selectedSlot) params.set('slot', selectedSlot.local_start);
                        const qs = params.toString();
                        return qs
                          ? `/providers/${provider.slug}?${qs}`
                          : `/providers/${provider.slug}`;
                      })()
                    )}`}
                  >
                    Sign in to Book Appointment
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Weekly Working Hours</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              {availability.length === 0 ? (
                <p className="text-muted-foreground">Schedule not configured yet.</p>
              ) : (
                availability.map((w, idx) => (
                  <div key={w.id ?? idx} className="flex justify-between">
                    <span className="font-medium text-foreground">{DAY_NAMES[w.day_of_week]}</span>
                    <span className="text-muted-foreground">
                      {w.start_time.slice(0, 5)} – {w.end_time.slice(0, 5)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Activity</DialogTitle>
            <DialogDescription>
              Submit a report about {provider.business_name} for administrator review.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitReport} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="report-reason">Reason Category</Label>
              <select
                id="report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="scheduling_abuse">Scheduling Abuse</option>
                <option value="no_show_abuse">Repeated No-Show / Cancellation</option>
                <option value="inappropriate_behavior">Inappropriate Behavior</option>
                <option value="fraud">Misleading / Fraud</option>
                <option value="spam">Spam</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-desc">Details (min 10 characters)</Label>
              <Textarea
                id="report-desc"
                required
                minLength={10}
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                placeholder="Describe what happened..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReportOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={reportSubmitting}>
                {reportSubmitting ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
