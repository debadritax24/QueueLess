'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { ProviderNav } from '@/components/navigation/provider-nav';
import { EmptyState } from '@/components/shared/state-panels';
import { AppointmentStatusBadge, ProviderApprovalBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';
import { formatCurrency, formatDateTime, isValidIanaTimezoneClient } from '@/lib/utils';
import type { Appointment, ProviderCategory } from '@/types/api';

interface ProviderAnalytics {
  pending_count: number;
  today_confirmed_count: number;
  completed_30d_count: number;
  cancelled_30d_count: number;
  estimated_revenue_30d_cents: number;
}

export default function ProviderDashboardPage() {
  const { provider, refreshAuth } = useAuth();
  const [analytics, setAnalytics] = useState<ProviderAnalytics | null>(null);
  const [incoming, setIncoming] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);

  // Onboarding state
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState<ProviderCategory>('clinic');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [timezone, setTimezone] = useState(
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
      : 'Asia/Kolkata'
  );
  const [autoConfirm, setAutoConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingRejected, setEditingRejected] = useState(false);
  const [busyApptId, setBusyApptId] = useState<string | null>(null);

  useEffect(() => {
    if (provider && editingRejected) {
      setBusinessName(provider.business_name);
      setCategory(provider.category);
      setDescription(provider.description ?? '');
      setAddress(provider.address ?? '');
      setCity(provider.city ?? '');
      setPhone(provider.phone ?? '');
      setTimezone(provider.timezone);
      setAutoConfirm(provider.auto_confirm_bookings);
    }
  }, [provider, editingRejected]);

  const loadDashboard = useCallback(async () => {
    if (!provider) return;
    setLoading(true);
    try {
      const [statsRes, apptsRes] = await Promise.all([
        apiRequest<ProviderAnalytics>('/provider/analytics', { auth: true }),
        apiRequest<Appointment[]>('/provider/appointments?view=incoming&limit=10', { auth: true }),
      ]);
      setAnalytics(statsRes.data);
      setIncoming(apptsRes.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [provider]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessName.trim().length < 2) {
      toast.error('Business name must be at least 2 characters.');
      return;
    }
    if (!isValidIanaTimezoneClient(timezone)) {
      toast.error('Enter a valid IANA timezone (e.g. Asia/Kolkata).');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/auth/provider-onboarding', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          business_name: businessName.trim(),
          category,
          description: description.trim() || null,
          address: address.trim() || null,
          city: city.trim() || null,
          phone: phone.trim() || null,
          timezone: timezone.trim(),
          auto_confirm_bookings: autoConfirm,
        }),
      });
      toast.success('Business profile submitted for admin approval!');
      setEditingRejected(false);
      await refreshAuth(undefined, { force: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Onboarding failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (apptId: string, status: 'confirmed' | 'rejected') => {
    setBusyApptId(apptId);
    try {
      await apiRequest(`/provider/appointments/${apptId}/status`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({
          status,
          reason: status === 'rejected' ? 'Slot unavailable' : 'Confirmed by provider',
        }),
      });
      toast.success(status === 'confirmed' ? 'Appointment confirmed!' : 'Request rejected and slot freed.');
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyApptId(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['provider']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        {!provider || editingRejected ? (
          <Card className="mx-auto max-w-2xl">
            <CardHeader>
              <CardTitle>
                {editingRejected ? 'Update & Re-Submit Provider Application' : 'Complete Your Provider Onboarding'}
              </CardTitle>
              <CardDescription>
                Set up your business profile so administrators can verify and list you on QueueLess.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleOnboarding} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Business Name</Label>
                  <Input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ProviderCategory)}
                      className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="clinic">Clinic</option>
                      <option value="salon">Salon</option>
                      <option value="tutor">Tutor</option>
                      <option value="repair">Repair Center</option>
                      <option value="consulting">Consulting</option>
                      <option value="fitness">Fitness</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>City</Label>
                    <Input value={city} onChange={(e) => setCity(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Address</Label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Business Phone</Label>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Timezone (IANA)</Label>
                    <Input required value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-input accent-accent"
                    checked={autoConfirm}
                    onChange={(e) => setAutoConfirm(e.target.checked)}
                  />
                  Automatically confirm new bookings without manual review
                </label>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Provider Profile'}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="type-page-heading">{provider.business_name}</h1>
                  <ProviderApprovalBadge status={provider.approval_status} />
                </div>
                <p className="type-small">
                  Manage incoming bookings, services, and real-time calendar availability.
                </p>
              </div>
              {provider.approval_status === 'approved' && (
                <Button variant="outline" asChild>
                  <Link href={`/providers/${provider.slug}`}>View Public Listing</Link>
                </Button>
              )}
            </div>

            {provider.approval_status !== 'approved' && (
              <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  Your provider account status is currently{' '}
                  <strong className="capitalize">{provider.approval_status}</strong>.{' '}
                  {provider.approval_status === 'rejected'
                    ? 'Update your business details and re-submit for administrator review.'
                    : 'You can configure your services and working schedule now; customers can discover and book once an administrator approves your profile.'}
                  {provider.status_reason && <div className="mt-1">Note: {provider.status_reason}</div>}
                </div>
                {provider.approval_status === 'rejected' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingRejected(true)}
                  >
                    Edit &amp; Re-submit
                  </Button>
                )}
              </div>
            )}

            <ProviderNav />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Pending Requests</CardDescription>
                  <CardTitle className="font-serif text-3xl font-normal tabular-nums">{analytics?.pending_count ?? 0}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Today&apos;s Confirmed</CardDescription>
                  <CardTitle className="font-serif text-3xl font-normal tabular-nums">{analytics?.today_confirmed_count ?? 0}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Completed (30d)</CardDescription>
                  <CardTitle className="font-serif text-3xl font-normal tabular-nums">{analytics?.completed_30d_count ?? 0}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Est. Revenue (30d)</CardDescription>
                  <CardTitle className="font-serif text-3xl font-normal tabular-nums">
                    {formatCurrency(analytics?.estimated_revenue_30d_cents ?? 0)}
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Incoming Booking Requests</h2>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/provider/appointments">View Full Schedule</Link>
                </Button>
              </div>

              {loading ? (
                <p className="text-sm text-muted-foreground">Loading requests...</p>
              ) : incoming.length === 0 ? (
                <EmptyState
                  title="No pending booking requests"
                  description="New customer appointment requests requiring review will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {incoming.map((a) => (
                    <Card key={a.id}>
                      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm">{a.service?.name}</span>
                            <AppointmentStatusBadge status={a.status} />
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Customer: {a.customer?.full_name} ({a.customer?.email})
                          </div>
                          <div className="text-xs font-medium">
                            {formatDateTime(a.start_at, provider.timezone)} ({a.duration_minutes_snapshot}m)
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={busyApptId === a.id}
                            onClick={() => handleDecision(a.id, 'confirmed')}
                          >
                            <Check className="h-4 w-4" /> Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyApptId === a.id}
                            onClick={() => handleDecision(a.id, 'rejected')}
                          >
                            <X className="h-4 w-4" /> Reject
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </RoleGuard>
  );
}
