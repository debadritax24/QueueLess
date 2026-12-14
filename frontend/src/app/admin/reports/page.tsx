'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { AdminNav } from '@/components/navigation/admin-nav';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/shared/state-panels';
import { ReportStatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import type { ActivityReport, ReportStatus } from '@/types/api';

export default function AdminReportsPage() {
  const { loading: authLoading, profile } = useAuth();
  const [reports, setReports] = useState<ActivityReport[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeReport, setActiveReport] = useState<ActivityReport | null>(null);
  const [nextStatus, setNextStatus] = useState<ReportStatus>('under_review');
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadReports = useCallback(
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
        const res = await apiRequest<ActivityReport[]>(`/admin/reports?${params.toString()}`, {
          auth: true,
          signal,
        });
        if (!signal?.aborted) setReports(res.data);
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch reports');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [authLoading, profile?.role, statusFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadReports(controller.signal);
    return () => controller.abort();
  }, [loadReports]);

  const openTriage = (report: ActivityReport) => {
    setActiveReport(report);
    setNextStatus(report.status === 'open' ? 'under_review' : report.status);
    setAdminNotes(report.admin_notes ?? '');
  };

  const saveTriage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport || saving) return;
    setSaving(true);
    try {
      await apiRequest(`/admin/reports/${activeReport.id}`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ status: nextStatus, admin_notes: adminNotes.trim() || null }),
      });
      toast.success('Report updated.');
      setActiveReport(null);
      await loadReports();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update report');
    } finally {
      setSaving(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['admin']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Reported Activity Queue</h1>
          <p className="type-small">
            Investigate, document, and resolve reports submitted by customers or providers.
          </p>
        </div>

        <AdminNav />

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All Reports</option>
            <option value="open">Open</option>
            <option value="under_review">Under Review</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </select>
        </div>

        {error && <ErrorBanner message={error} onRetry={loadReports} />}

        {loading ? (
          <LoadingCards count={3} />
        ) : reports.length === 0 ? (
          <EmptyState
            title="No reports in this queue"
            description="User-submitted activity reports will appear here for review."
          />
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <Card key={r.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base capitalize">
                        {r.reason_category.replace('_', ' ')} ({r.target_type})
                      </CardTitle>
                      <CardDescription>Submitted {formatDateTime(r.created_at)}</CardDescription>
                    </div>
                    <ReportStatusBadge status={r.status} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm">{r.description}</p>
                  {r.admin_notes && (
                    <div className="rounded-md bg-muted p-2.5 text-xs">
                      <strong>Admin notes:</strong> {r.admin_notes}
                    </div>
                  )}
                  <Button size="sm" variant="outline" onClick={() => openTriage(r)}>
                    Review / Update Status
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(activeReport)} onOpenChange={(o) => !o && setActiveReport(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Triage Activity Report</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTriage} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Resolution Status</Label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="open">Open</option>
                <option value="under_review">Under Review</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Administrator Notes</Label>
              <Textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Document findings and actions taken..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActiveReport(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Triage'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </RoleGuard>
  );
}
