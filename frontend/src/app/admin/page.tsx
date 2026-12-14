'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { AdminNav } from '@/components/navigation/admin-nav';
import { ErrorBanner, LoadingCards } from '@/components/shared/state-panels';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiRequest } from '@/lib/api';

interface AdminOverview {
  users_by_role: Record<'customer' | 'provider' | 'admin', number>;
  providers_by_status: Record<'pending' | 'approved' | 'rejected' | 'suspended', number>;
  appointments_by_status: Record<string, number>;
  open_reports_count: number;
}

export default function AdminOverviewPage() {
  const { loading: authLoading, profile } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (authLoading || profile?.role !== 'admin') {
      if (!authLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AdminOverview>('/admin/overview', { auth: true });
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform overview');
    } finally {
      setLoading(false);
    }
  }, [authLoading, profile?.role]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <RoleGuard allowedRoles={['admin']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Platform Administration</h1>
          <p className="type-small">
            Monitor platform health, verify providers, oversee bookings, and moderate reports.
          </p>
        </div>

        <AdminNav />

        {error && <ErrorBanner message={error} onRetry={loadOverview} />}

        {loading || !data ? (
          <LoadingCards count={4} />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Customers</CardDescription>
                  <CardTitle className="font-serif text-3xl font-normal tabular-nums">{data.users_by_role.customer ?? 0}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Button variant="link" className="px-0" asChild>
                    <Link href="/admin/users">Manage Customers</Link>
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Pending Provider Approvals</CardDescription>
                  <CardTitle className="font-serif text-3xl font-normal tabular-nums">{data.providers_by_status.pending ?? 0}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Button variant="link" className="px-0" asChild>
                    <Link href="/admin/providers">Review Providers</Link>
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Approved Providers</CardDescription>
                  <CardTitle className="font-serif text-3xl font-normal tabular-nums">{data.providers_by_status.approved ?? 0}</CardTitle>
                </CardHeader>
                <CardContent>
                  <span className="text-xs text-muted-foreground">
                    Suspended: {data.providers_by_status.suspended ?? 0}
                  </span>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Open Activity Reports</CardDescription>
                  <CardTitle className="font-serif text-3xl font-normal tabular-nums">{data.open_reports_count}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Button variant="link" className="px-0" asChild>
                    <Link href="/admin/reports">Inspect Reports</Link>
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Appointments Breakdown</CardTitle>
                <CardDescription>Live platform counts by appointment lifecycle state.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
                {Object.entries(data.appointments_by_status).map(([status, count]) => (
                  <div key={status} className="rounded-lg border p-3 text-center">
                    <div className="font-serif text-2xl font-normal tabular-nums">{count}</div>
                    <div className="text-xs capitalize text-muted-foreground">
                      {status.replace('_', ' ')}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
