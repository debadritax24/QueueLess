'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RoleGuard } from '@/components/auth/role-guard';
import { AdminNav } from '@/components/navigation/admin-nav';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/shared/state-panels';
import { ProviderApprovalBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';
import type { ServiceProvider } from '@/types/api';

export default function AdminProvidersPage() {
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reasonModal, setReasonModal] = useState<{
    provider: ServiceProvider;
    targetStatus: 'rejected' | 'suspended';
  } | null>(null);
  const [reasonText, setReasonText] = useState('');

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (statusFilter !== 'all') params.set('approvalStatus', statusFilter);
      if (q.trim()) params.set('q', q.trim());
      const res = await apiRequest<ServiceProvider[]>(`/admin/providers?${params.toString()}`, {
        auth: true,
      });
      setProviders(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch providers');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q]);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  const changeApproval = async (
    providerId: string,
    approval_status: 'approved' | 'rejected' | 'suspended',
    status_reason?: string
  ) => {
    try {
      await apiRequest(`/admin/providers/${providerId}/approval`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ approval_status, status_reason: status_reason || null }),
      });
      toast.success(`Provider status updated to ${approval_status}.`);
      setReasonModal(null);
      setReasonText('');
      await loadProviders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  return (
    <RoleGuard allowedRoles={['admin']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Manage Service Providers</h1>
          <p className="type-small">
            Approve new business applications, reject invalid entries, or suspend providers.
          </p>
        </div>

        <AdminNav />

        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search business name or city..."
            className="sm:max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All Approval Statuses</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        {error && <ErrorBanner message={error} onRetry={loadProviders} />}

        {loading ? (
          <LoadingCards count={3} />
        ) : providers.length === 0 ? (
          <EmptyState
            title="No providers found"
            description="No providers match the current filter."
          />
        ) : (
          <div className="space-y-3">
            {providers.map((p) => (
              <Card key={p.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{p.business_name}</CardTitle>
                      <CardDescription>
                        Category: <span className="capitalize">{p.category}</span> • City:{' '}
                        {p.city || 'N/A'} • Owner: {p.owner?.full_name} ({p.owner?.email})
                      </CardDescription>
                    </div>
                    <ProviderApprovalBadge status={p.approval_status} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}
                  {p.status_reason && (
                    <p className="text-xs text-amber-800 dark:text-amber-300">
                      Moderation note: {p.status_reason}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {p.approval_status !== 'approved' && (
                      <Button
                        size="sm"
                        onClick={() => changeApproval(p.id, 'approved', 'Verified by admin')}
                      >
                        Approve / Reactivate
                      </Button>
                    )}
                    {p.approval_status === 'pending' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReasonModal({ provider: p, targetStatus: 'rejected' })}
                      >
                        Reject
                      </Button>
                    )}
                    {p.approval_status !== 'suspended' && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setReasonModal({ provider: p, targetStatus: 'suspended' })}
                      >
                        Suspend
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(reasonModal)} onOpenChange={(o) => !o && setReasonModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">
              {reasonModal?.targetStatus} {reasonModal?.provider.business_name}
            </DialogTitle>
            <DialogDescription>
              Provide a clear reason visible to the service provider.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Moderation Reason</Label>
              <Textarea
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Reason for rejection or suspension..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReasonModal(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() =>
                  reasonModal &&
                  changeApproval(reasonModal.provider.id, reasonModal.targetStatus, reasonText)
                }
              >
                Confirm
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </RoleGuard>
  );
}
