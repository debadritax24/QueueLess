'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, Clock, Flag, History, RefreshCw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { AppointmentCalendar } from '@/components/shared/appointment-calendar';
import { RoleGuard } from '@/components/auth/role-guard';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/shared/state-panels';
import { AppointmentStatusBadge } from '@/components/shared/status-badge';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ApiClientError, apiRequest } from '@/lib/api';
import { formatCurrency, formatDateTime, getTodayIsoInTimezone } from '@/lib/utils';
import type {
  Appointment,
  AppointmentStatusHistory,
  AvailableSlot,
} from '@/types/api';

export default function CustomerAppointmentsPage() {
  const { loading: authLoading, profile } = useAuth();
  const [scope, setScope] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [calendarFilterDate, setCalendarFilterDate] = useState<string>('');

  // History modal
  const [historyAppt, setHistoryAppt] = useState<Appointment | null>(null);
  const [historyRows, setHistoryRows] = useState<AppointmentStatusHistory[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [mutating, setMutating] = useState(false);

  // Reschedule modal
  const [reschedTarget, setReschedTarget] = useState<Appointment | null>(null);
  const [reschedDate, setReschedDate] = useState<string>(() => getTodayIsoInTimezone('Asia/Kolkata'));
  const [reschedSlots, setReschedSlots] = useState<AvailableSlot[]>([]);
  const [loadingReschedSlots, setLoadingReschedSlots] = useState(false);
  const [reschedSlotsError, setReschedSlotsError] = useState<string | null>(null);
  const [pickedSlot, setPickedSlot] = useState<AvailableSlot | null>(null);
  const [reschedReason, setReschedReason] = useState('');

  // Report modal
  const [reportTarget, setReportTarget] = useState<Appointment | null>(null);
  const [reportCategory, setReportCategory] = useState('scheduling_abuse');
  const [reportDesc, setReportDesc] = useState('');

  const loadAppointments = useCallback(
    async (signal?: AbortSignal) => {
      if (authLoading || profile?.role !== 'customer') {
        if (!authLoading) setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<Appointment[]>(`/appointments?scope=${scope}&limit=50`, {
          auth: true,
          signal,
        });
        if (!signal?.aborted) setAppointments(res.data);
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to load appointments');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [authLoading, profile?.role, scope]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadAppointments(controller.signal);
    return () => controller.abort();
  }, [loadAppointments]);

  const highlightedDates = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of appointments) {
      map[a.appointment_date] = (map[a.appointment_date] ?? 0) + 1;
    }
    return map;
  }, [appointments]);

  const visibleAppointments = useMemo(() => {
    if (!calendarFilterDate) return appointments;
    return appointments.filter((a) => a.appointment_date === calendarFilterDate);
  }, [appointments, calendarFilterDate]);

  const openHistory = async (appt: Appointment) => {
    setHistoryAppt(appt);
    setHistoryRows([]);
    setLoadingHistory(true);
    try {
      const res = await apiRequest<{ history: AppointmentStatusHistory[] }>(
        `/appointments/${appt.id}`,
        { auth: true }
      );
      setHistoryRows(res.data.history);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to fetch timeline');
    } finally {
      setLoadingHistory(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setMutating(true);
    try {
      await apiRequest(`/appointments/${cancelTarget.id}/cancel`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ reason: cancelReason.trim() || null }),
      });
      toast.success('Appointment cancelled and slot released.');
      setCancelTarget(null);
      setCancelReason('');
      await loadAppointments();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel appointment');
    } finally {
      setMutating(false);
    }
  };

  const fetchRescheduleSlots = useCallback(async (appt: Appointment, dateStr: string) => {
    setLoadingReschedSlots(true);
    setReschedSlotsError(null);
    setPickedSlot(null);
    try {
      const res = await apiRequest<{ slots: AvailableSlot[] }>(
        `/providers/${appt.provider_id}/slots?serviceId=${appt.service_id}&date=${dateStr}`
      );
      setReschedSlots(res.data.slots);
    } catch (err) {
      setReschedSlotsError(err instanceof Error ? err.message : 'Unable to fetch open slots');
      setReschedSlots([]);
    } finally {
      setLoadingReschedSlots(false);
    }
  }, []);

  const openReschedule = (appt: Appointment) => {
    const tzToday = getTodayIsoInTimezone(appt.provider?.timezone || 'Asia/Kolkata');
    const startDate = appt.appointment_date >= tzToday ? appt.appointment_date : tzToday;
    setReschedTarget(appt);
    setReschedDate(startDate);
    setReschedReason('');
    fetchRescheduleSlots(appt, startDate);
  };

  const confirmReschedule = async () => {
    if (!reschedTarget || !pickedSlot) return;
    setMutating(true);
    try {
      await apiRequest(`/appointments/${reschedTarget.id}/reschedule`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({
          new_start_at: pickedSlot.start_at,
          reason: reschedReason.trim() || null,
        }),
      });
      toast.success('Appointment rescheduled!');
      setReschedTarget(null);
      await loadAppointments();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'SLOT_CONFLICT') {
        toast.error('That new slot was just taken. Refreshing slots...');
        await fetchRescheduleSlots(reschedTarget, reschedDate);
      } else {
        toast.error(err instanceof Error ? err.message : 'Unable to reschedule');
      }
    } finally {
      setMutating(false);
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || mutating) return;
    const trimmed = reportDesc.trim();
    if (trimmed.length < 10) {
      toast.error('Please enter at least 10 characters describing the issue.');
      return;
    }
    setMutating(true);
    try {
      await apiRequest('/reports', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          target_type: 'appointment',
          target_appointment_id: reportTarget.id,
          reason_category: reportCategory,
          description: trimmed,
        }),
      });
      toast.success('Activity report submitted.');
      setReportTarget(null);
      setReportDesc('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit report');
    } finally {
      setMutating(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['customer']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="type-page-heading">My Appointments</h1>
            <p className="type-small">
              Track live statuses, reschedule open slots, or cancel bookings.
            </p>
          </div>
          <Button asChild>
            <Link href="/explore">Book New Appointment</Link>
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-4">
          <div className="space-y-3">
            <AppointmentCalendar
              selectedDate={calendarFilterDate}
              onSelectDate={(d) => setCalendarFilterDate((prev) => (prev === d ? '' : d))}
              highlightedDates={highlightedDates}
            />
            {calendarFilterDate && (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setCalendarFilterDate('')}
              >
                Clear Date Filter ({calendarFilterDate})
              </Button>
            )}
          </div>

          <div className="lg:col-span-3 space-y-4">
            <Tabs
              value={scope}
              onValueChange={(v) => {
                setScope(v as 'upcoming' | 'past' | 'all');
                setCalendarFilterDate('');
              }}
            >
              <TabsList>
                <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
                <TabsTrigger value="past">Previous</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>
            </Tabs>

            {error && <ErrorBanner message={error} onRetry={loadAppointments} />}

            {loading ? (
              <LoadingCards count={3} />
            ) : visibleAppointments.length === 0 ? (
              <EmptyState
                title="No appointments in this view"
                description="Explore approved local providers and pick an open time slot to get started."
                action={
                  <Button asChild>
                    <Link href="/explore">Browse Providers</Link>
                  </Button>
                }
              />
            ) : (
              <div className="space-y-4">
                {visibleAppointments.map((appt) => {
                  const isFutureMutable =
                    ['pending', 'confirmed'].includes(appt.status) &&
                    new Date(appt.start_at).getTime() > Date.now();

                  return (
                    <Card key={appt.id}>
                      <CardHeader className="pb-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <CardTitle className="text-base">
                              {appt.service?.name ?? 'Service'} —{' '}
                              {appt.provider?.business_name ?? 'Provider'}
                            </CardTitle>
                            <CardDescription>
                              {formatDateTime(appt.start_at, appt.provider?.timezone)} (
                              {appt.provider?.timezone})
                            </CardDescription>
                          </div>
                          <AppointmentStatusBadge status={appt.status} />
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {appt.duration_minutes_snapshot} mins
                          </span>
                          <span>
                            Price:{' '}
                            <strong>
                              {formatCurrency(
                                appt.price_cents_snapshot,
                                appt.service?.currency ?? 'INR'
                              )}
                            </strong>
                          </span>
                          {appt.reschedule_count > 0 && (
                            <span>Rescheduled {appt.reschedule_count}x</span>
                          )}
                        </div>

                        {appt.provider_notes && (
                          <div className="rounded-md bg-muted/60 p-2.5 text-xs">
                            <strong>Provider note:</strong> {appt.provider_notes}
                          </div>
                        )}
                        {appt.cancellation_reason && (
                          <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                            <strong>Reason:</strong> {appt.cancellation_reason}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" onClick={() => openHistory(appt)}>
                            <History className="h-3.5 w-3.5" /> Timeline
                          </Button>
                          {isFutureMutable && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openReschedule(appt)}
                              >
                                <RefreshCw className="h-3.5 w-3.5" /> Reschedule
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => setCancelTarget(appt)}
                              >
                                <XCircle className="h-3.5 w-3.5" /> Cancel
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setReportTarget(appt)}
                          >
                            <Flag className="h-3.5 w-3.5" /> Report
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Status History Modal */}
      <Dialog open={Boolean(historyAppt)} onOpenChange={(o) => !o && setHistoryAppt(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Appointment Status History</DialogTitle>
            <DialogDescription>{historyAppt?.service?.name}</DialogDescription>
          </DialogHeader>
          {loadingHistory ? (
            <p className="text-sm text-muted-foreground">Loading timeline...</p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {historyRows.map((h) => (
                <div key={h.id} className="border-l-2 border-primary pl-3 py-1 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium capitalize">
                      {h.previous_status ? `${h.previous_status} -> ` : ''}
                      {h.new_status}
                    </span>
                    <span className="text-xs text-muted-foreground capitalize">
                      by {h.changed_by_role}
                    </span>
                  </div>
                  {h.reason && <p className="text-xs text-muted-foreground">{h.reason}</p>}
                  <p className="text-[11px] text-muted-foreground">
                    {formatDateTime(h.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Cancel Modal */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Appointment</DialogTitle>
            <DialogDescription>
              Cancelling immediately releases this time slot back to the provider&apos;s calendar.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cancel-reason">Cancellation Reason (Optional)</Label>
              <Textarea
                id="cancel-reason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Share a brief reason..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCancelTarget(null)}>
                Keep Booking
              </Button>
              <Button variant="destructive" disabled={mutating} onClick={confirmCancel}>
                {mutating ? 'Cancelling...' : 'Confirm Cancel'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reschedule Modal */}
      <Dialog open={Boolean(reschedTarget)} onOpenChange={(o) => !o && setReschedTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Reschedule Appointment</DialogTitle>
            <DialogDescription>
              Choose a new date and open slot. Your current time stays reserved unless the change succeeds.
            </DialogDescription>
          </DialogHeader>
          {reschedTarget && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <AppointmentCalendar
                  selectedDate={reschedDate}
                  onSelectDate={(d) => {
                    setReschedDate(d);
                    fetchRescheduleSlots(reschedTarget, d);
                  }}
                  disablePast
                />
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <Calendar className="h-4 w-4 text-primary" />
                    Available Times ({reschedDate})
                  </div>
                  {loadingReschedSlots ? (
                    <p className="text-xs text-muted-foreground">Loading slots...</p>
                  ) : reschedSlotsError ? (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{reschedSlotsError}</p>
                  ) : reschedSlots.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No slots open on this day.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                      {reschedSlots.map((slot) => (
                        <Button
                          key={slot.start_at}
                          size="sm"
                          variant={pickedSlot?.start_at === slot.start_at ? 'default' : 'outline'}
                          onClick={() => setPickedSlot(slot)}
                        >
                          {slot.local_start}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Reason (Optional)</Label>
                <Textarea
                  value={reschedReason}
                  onChange={(e) => setReschedReason(e.target.value)}
                  placeholder="Why are you moving this booking?"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setReschedTarget(null)}>
                  Close
                </Button>
                <Button disabled={!pickedSlot || mutating} onClick={confirmReschedule}>
                  {mutating ? 'Updating...' : 'Save New Time'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Report Modal */}
      <Dialog open={Boolean(reportTarget)} onOpenChange={(o) => !o && setReportTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Appointment Issue</DialogTitle>
            <DialogDescription>Administrators review all submitted reports.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitReport} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <select
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="scheduling_abuse">Scheduling Abuse</option>
                <option value="no_show_abuse">No-Show Issue</option>
                <option value="inappropriate_behavior">Inappropriate Behavior</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                required
                minLength={10}
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReportTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutating}>
                {mutating ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </RoleGuard>
  );
}
