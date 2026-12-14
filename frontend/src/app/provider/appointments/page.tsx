'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { ProviderNav } from '@/components/navigation/provider-nav';
import { AppointmentCalendar } from '@/components/shared/appointment-calendar';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/shared/state-panels';
import { AppointmentStatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { apiRequest } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { Appointment, AppointmentStatus } from '@/types/api';

export default function ProviderAppointmentsPage() {
  const { provider } = useAuth();
  const [view, setView] = useState<'incoming' | 'upcoming' | 'history' | 'all'>('all');
  const [selectedDate, setSelectedDate] = useState('');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAppointments = useCallback(
    async (signal?: AbortSignal) => {
      if (!provider) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<Appointment[]>(
          `/provider/appointments?view=${view}&limit=50`,
          { auth: true, signal }
        );
        if (!signal?.aborted) setAppointments(res.data);
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch appointments');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [provider, view]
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

  const visible = useMemo(() => {
    if (!selectedDate) return appointments;
    return appointments.filter((a) => a.appointment_date === selectedDate);
  }, [appointments, selectedDate]);

  const updateStatus = async (id: string, status: AppointmentStatus) => {
    setBusyId(id);
    try {
      await apiRequest(`/provider/appointments/${id}/status`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ status }),
      });
      toast.success(`Appointment marked as ${status}.`);
      await loadAppointments();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['provider']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Appointments &amp; Calendar</h1>
          <p className="type-small">
            Accept/reject requests and update live service delivery statuses.
          </p>
        </div>

        <ProviderNav />

        {!provider ? (
          <EmptyState
            title="Complete business onboarding first"
            description="Set up your business profile on the Provider Overview page before viewing bookings."
            action={
              <Button asChild>
                <Link href="/provider">Go to Onboarding</Link>
              </Button>
            }
          />
        ) : (
        <div className="grid gap-6 lg:grid-cols-4">
          <div className="space-y-3">
            <AppointmentCalendar
              selectedDate={selectedDate}
              onSelectDate={(d) => setSelectedDate((p) => (p === d ? '' : d))}
              highlightedDates={highlightedDates}
              timeZone={provider.timezone}
            />
            {selectedDate && (
              <Button variant="outline" size="sm" className="w-full" onClick={() => setSelectedDate('')}>
                Show All Dates
              </Button>
            )}
          </div>

          <div className="lg:col-span-3 space-y-4">
            <Tabs
              value={view}
              onValueChange={(v) => {
                setView(v as typeof view);
                setSelectedDate('');
              }}
            >
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="incoming">Incoming</TabsTrigger>
                <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>
            </Tabs>

            {error && <ErrorBanner message={error} onRetry={loadAppointments} />}

            {loading ? (
              <LoadingCards count={3} />
            ) : visible.length === 0 ? (
              <EmptyState
                title="No appointments found"
                description="Bookings matching this filter will appear here."
              />
            ) : (
              <div className="space-y-3">
                {visible.map((appt) => (
                  <Card key={appt.id}>
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-base">
                            {appt.service?.name} • {appt.customer?.full_name}
                          </CardTitle>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(appt.start_at, provider?.timezone)} •{' '}
                            {appt.duration_minutes_snapshot} mins •{' '}
                            {formatCurrency(appt.price_cents_snapshot, appt.service?.currency ?? 'INR')}
                          </p>
                        </div>
                        <AppointmentStatusBadge status={appt.status} />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {appt.customer_notes && (
                        <p className="text-xs text-muted-foreground">
                          <strong>Customer notes:</strong> {appt.customer_notes}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {appt.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              disabled={busyId === appt.id}
                              onClick={() => updateStatus(appt.id, 'confirmed')}
                            >
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={busyId === appt.id}
                              onClick={() => updateStatus(appt.id, 'rejected')}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {appt.status === 'confirmed' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === appt.id}
                              onClick={() => updateStatus(appt.id, 'in_progress')}
                            >
                              Start Session
                            </Button>
                            <Button
                              size="sm"
                              disabled={busyId === appt.id}
                              onClick={() => updateStatus(appt.id, 'completed')}
                            >
                              Mark Completed
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === appt.id || new Date(appt.start_at).getTime() > Date.now()}
                              title={
                                new Date(appt.start_at).getTime() > Date.now()
                                  ? 'No-show can only be marked after appointment start time'
                                  : undefined
                              }
                              onClick={() => updateStatus(appt.id, 'no_show')}
                            >
                              No-Show
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={busyId === appt.id}
                              onClick={() => updateStatus(appt.id, 'cancelled')}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
                        {appt.status === 'in_progress' && (
                          <Button
                            size="sm"
                            disabled={busyId === appt.id}
                            onClick={() => updateStatus(appt.id, 'completed')}
                          >
                            Complete Appointment
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
        )}
      </div>
    </RoleGuard>
  );
}
