'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { AdminNav } from '@/components/navigation/admin-nav';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/shared/state-panels';
import { AppointmentStatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { Appointment } from '@/types/api';

export default function AdminAppointmentsPage() {
  const { loading: authLoading, profile } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAppointments = useCallback(
    async (signal?: AbortSignal) => {
      if (authLoading || profile?.role !== 'admin') {
        if (!authLoading) setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: '50' });
        if (statusFilter !== 'all') params.set('status', statusFilter);
        const res = await apiRequest<Appointment[]>(`/admin/appointments?${params.toString()}`, {
          auth: true,
          signal,
        });
        if (!signal?.aborted) setAppointments(res.data);
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch platform appointments');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [authLoading, profile?.role, statusFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadAppointments(controller.signal);
    return () => controller.abort();
  }, [loadAppointments]);

  const forceCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || submitting) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      toast.error('Please enter a moderation reason of at least 3 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest(`/admin/appointments/${cancelTarget.id}/cancel`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ reason: trimmed }),
      });
      toast.success('Appointment cancelled by administrator.');
      setCancelTarget(null);
      setReason('');
      await loadAppointments();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cancellation failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['admin']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Monitor Platform Appointments</h1>
          <p className="type-small">
            Inspect all bookings across providers and intervene when disputes arise.
          </p>
        </div>

        <AdminNav />

        <div className="flex gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="rejected">Rejected</option>
            <option value="no_show">No Show</option>
          </select>
        </div>

        {error && <ErrorBanner message={error} onRetry={loadAppointments} />}

        {loading ? (
          <LoadingCards count={3} />
        ) : appointments.length === 0 ? (
          <EmptyState
            title="No appointments found"
            description="No bookings match this filter yet."
          />
        ) : (
          <div className="space-y-3">
            {appointments.map((a) => (
              <Card key={a.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">
                        {a.service?.name} — {a.provider?.business_name}
                      </span>
                      <AppointmentStatusBadge status={a.status} />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Customer: {a.customer?.full_name} ({a.customer?.email}) •{' '}
                      {formatDateTime(a.start_at, a.provider?.timezone)} •{' '}
                      {formatCurrency(a.price_cents_snapshot, a.service?.currency ?? 'INR')}
                    </div>
                  </div>
                  {['pending', 'confirmed', 'in_progress'].includes(a.status) && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setReason('');
                        setCancelTarget(a);
                      }}
                    >
                      Force Cancel
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(cancelTarget)} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Administrator Force Cancel</DialogTitle>
            <DialogDescription>
              Cancels this appointment and releases the time slot immediately.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={forceCancel} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Moderation Reason (required)</Label>
              <Textarea
                required
                minLength={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for intervention..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
                Close
              </Button>
              <Button type="submit" variant="destructive" disabled={submitting}>
                {submitting ? 'Cancelling...' : 'Confirm Cancel'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </RoleGuard>
  );
}
