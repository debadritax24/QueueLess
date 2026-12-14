'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { AdminNav } from '@/components/navigation/admin-nav';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/shared/state-panels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import type { Profile } from '@/types/api';

export default function AdminUsersPage() {
  const { loading: authLoading, profile: currentUser } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [roleFilter, setRoleFilter] = useState('customer');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 220);
    return () => clearTimeout(t);
  }, [q]);

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      if (authLoading || currentUser?.role !== 'admin') {
        if (!authLoading) setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: '50' });
        if (roleFilter !== 'all') params.set('role', roleFilter);
        if (debouncedQ.trim()) params.set('q', debouncedQ.trim());
        const res = await apiRequest<Profile[]>(`/admin/users?${params.toString()}`, {
          auth: true,
          signal,
        });
        if (!signal?.aborted) setUsers(res.data);
      } catch (err) {
        if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to load users');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [authLoading, currentUser?.role, roleFilter, debouncedQ]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers]);

  const toggleActive = async (user: Profile) => {
    setBusyId(user.id);
    try {
      await apiRequest(`/admin/users/${user.id}/status`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      toast.success(user.is_active ? 'Account suspended.' : 'Account reactivated.');
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update user status');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['admin']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Customers &amp; Users</h1>
          <p className="type-small">
            Inspect user accounts and suspend or reactivate access when needed.
          </p>
        </div>

        <AdminNav />

        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email..."
            className="sm:max-w-xs"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All Roles</option>
            <option value="customer">Customers</option>
            <option value="provider">Providers</option>
            <option value="admin">Admins</option>
          </select>
        </div>

        {error && <ErrorBanner message={error} onRetry={loadUsers} />}

        {loading ? (
          <LoadingCards count={3} />
        ) : users.length === 0 ? (
          <EmptyState title="No users found" description="Adjust your search or role filter." />
        ) : (
          <div className="space-y-3">
            {users.map((u) => (
              <Card key={u.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{u.full_name}</span>
                      <Badge variant="secondary" className="capitalize">
                        {u.role}
                      </Badge>
                      <Badge variant={u.is_active ? 'success' : 'danger'}>
                        {u.is_active ? 'Active' : 'Suspended'}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {u.email} • Timezone: {u.timezone}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={u.is_active ? 'destructive' : 'outline'}
                    disabled={u.id === currentUser?.id || busyId === u.id}
                    onClick={() => toggleActive(u)}
                  >
                    {busyId === u.id
                      ? 'Saving...'
                      : u.is_active
                      ? 'Suspend Account'
                      : 'Reactivate'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
