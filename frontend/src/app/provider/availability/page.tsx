'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { ProviderNav } from '@/components/navigation/provider-nav';
import { EmptyState } from '@/components/shared/state-panels';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequest } from '@/lib/api';
import { DAY_NAMES } from '@/lib/utils';
import type { AvailabilityException, AvailabilityWindow } from '@/types/api';

export default function ProviderAvailabilityPage() {
  const { provider } = useAuth();
  const [windows, setWindows] = useState<AvailabilityWindow[]>([]);
  const [exceptions, setExceptions] = useState<AvailabilityException[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Exception form
  const [excDate, setExcDate] = useState('');
  const [excClosed, setExcClosed] = useState(true);
  const [excStart, setExcStart] = useState('10:00');
  const [excEnd, setExcEnd] = useState('14:00');
  const [excReason, setExcReason] = useState('');
  const [addingException, setAddingException] = useState(false);
  const [deletingExcId, setDeletingExcId] = useState<string | null>(null);

  const loadSchedule = useCallback(async () => {
    if (!provider) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [winRes, excRes] = await Promise.all([
        apiRequest<AvailabilityWindow[]>('/provider/availability', { auth: true }),
        apiRequest<AvailabilityException[]>('/provider/availability/exceptions', { auth: true }),
      ]);
      setWindows(
        winRes.data.map((w) => ({
          day_of_week: w.day_of_week,
          start_time: w.start_time.slice(0, 5),
          end_time: w.end_time.slice(0, 5),
          is_available: w.is_available,
        }))
      );
      setExceptions(excRes.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to fetch schedule');
    } finally {
      setLoading(false);
    }
  }, [provider]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const addWindow = () => {
    setWindows((prev) => [
      ...prev,
      { day_of_week: 1, start_time: '09:00', end_time: '17:00', is_available: true },
    ]);
  };

  const removeWindow = (idx: number) => {
    setWindows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateWindow = (idx: number, patch: Partial<AvailabilityWindow>) => {
    setWindows((prev) => prev.map((w, i) => (i === idx ? { ...w, ...patch } : w)));
  };

  const saveWeeklySchedule = async () => {
    setSaving(true);
    try {
      await apiRequest('/provider/availability', {
        method: 'PUT',
        auth: true,
        body: JSON.stringify({ windows }),
      });
      toast.success('Weekly availability saved.');
      await loadSchedule();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save schedule');
    } finally {
      setSaving(false);
    }
  };

  const addException = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!excClosed && (!excStart || !excEnd || excEnd <= excStart)) {
      toast.error('Custom open hours require close time after open time.');
      return;
    }
    setAddingException(true);
    try {
      await apiRequest('/provider/availability/exceptions', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          exception_date: excDate,
          is_closed: excClosed,
          start_time: excClosed ? null : excStart,
          end_time: excClosed ? null : excEnd,
          reason: excReason.trim() || null,
        }),
      });
      toast.success('Date override added.');
      setExcDate('');
      setExcReason('');
      await loadSchedule();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to add override');
    } finally {
      setAddingException(false);
    }
  };

  const deleteException = async (id: string) => {
    setDeletingExcId(id);
    try {
      await apiRequest(`/provider/availability/exceptions/${id}`, {
        method: 'DELETE',
        auth: true,
      });
      toast.success('Date override removed.');
      await loadSchedule();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingExcId(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['provider']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Working Days &amp; Availability</h1>
          <p className="type-small">
            Set recurring weekly working shifts and date-specific closures or special hours.
          </p>
        </div>

        <ProviderNav />

        {!provider ? (
          <EmptyState
            title="Complete business onboarding first"
            description="Set up your business profile on the Provider Overview page before managing availability."
            action={
              <Button asChild>
                <Link href="/provider">Go to Onboarding</Link>
              </Button>
            }
          />
        ) : loading ? (
          <p className="text-sm text-muted-foreground">Loading schedule...</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Weekly Recurring Schedule</CardTitle>
                    <CardDescription>Add one or more non-overlapping shifts per day.</CardDescription>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={addWindow}>
                    <Plus className="h-4 w-4" /> Add Shift
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {windows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No shifts configured yet. Click &quot;Add Shift&quot; to open booking hours.
                  </p>
                ) : (
                  windows.map((w, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 items-center gap-2 rounded-lg border p-2.5"
                    >
                      <select
                        aria-label={`Shift ${idx + 1} day of week`}
                        value={w.day_of_week}
                        onChange={(e) => updateWindow(idx, { day_of_week: Number(e.target.value) })}
                        className="col-span-4 h-9 rounded-xl border border-input bg-card px-2 text-xs text-foreground"
                      >
                        {DAY_NAMES.map((day, dIdx) => (
                          <option key={day} value={dIdx}>
                            {day}
                          </option>
                        ))}
                      </select>
                      <Input
                        aria-label={`Shift ${idx + 1} start time`}
                        type="time"
                        value={w.start_time}
                        onChange={(e) => updateWindow(idx, { start_time: e.target.value })}
                        className="col-span-3 h-9 text-xs"
                      />
                      <Input
                        aria-label={`Shift ${idx + 1} end time`}
                        type="time"
                        value={w.end_time}
                        onChange={(e) => updateWindow(idx, { end_time: e.target.value })}
                        className="col-span-3 h-9 text-xs"
                      />
                      <div className="col-span-2 flex items-center justify-end gap-1">
                        <input
                          type="checkbox"
                          aria-label={`Shift ${idx + 1} enabled`}
                          title={w.is_available ? 'Shift enabled' : 'Shift paused'}
                          checked={w.is_available}
                          onChange={(e) => updateWindow(idx, { is_available: e.target.checked })}
                          className="h-4 w-4 rounded border-input accent-accent"
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Remove shift ${idx + 1}`}
                          onClick={() => removeWindow(idx)}
                        >
                          <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}

                <Button onClick={saveWeeklySchedule} disabled={saving} className="w-full">
                  {saving ? 'Saving...' : 'Save Weekly Schedule'}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Date Exceptions &amp; Holidays</CardTitle>
                <CardDescription>
                  Override recurring hours for holidays, time off, or extended days.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <form onSubmit={addException} className="space-y-3 rounded-lg border p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Date</Label>
                      <Input
                        type="date"
                        required
                        value={excDate}
                        onChange={(e) => setExcDate(e.target.value)}
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="flex items-center gap-2 text-sm text-foreground">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-input accent-accent"
                          checked={excClosed}
                          onChange={(e) => setExcClosed(e.target.checked)}
                        />
                        Closed all day
                      </label>
                    </div>
                  </div>
                  {!excClosed && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>Custom Open</Label>
                        <Input
                          type="time"
                          value={excStart}
                          onChange={(e) => setExcStart(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Custom Close</Label>
                        <Input
                          type="time"
                          value={excEnd}
                          onChange={(e) => setExcEnd(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label>Reason (Optional)</Label>
                    <Input
                      value={excReason}
                      onChange={(e) => setExcReason(e.target.value)}
                      placeholder="e.g. Public Holiday"
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={addingException}>
                    {addingException ? 'Saving...' : 'Save Date Override'}
                  </Button>
                </form>

                <div className="space-y-2">
                  {exceptions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No upcoming date overrides.</p>
                  ) : (
                    exceptions.map((exc) => (
                      <div
                        key={exc.id}
                        className="flex items-center justify-between rounded-lg border p-3 text-sm"
                      >
                        <div>
                          <div className="font-medium">{exc.exception_date}</div>
                          <div className="text-xs text-muted-foreground">
                            {exc.is_closed
                              ? 'Closed all day'
                              : `Custom hours: ${exc.start_time?.slice(0, 5)} – ${exc.end_time?.slice(0, 5)}`}
                            {exc.reason ? ` • ${exc.reason}` : ''}
                          </div>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={deletingExcId === exc.id}
                          aria-label={`Delete override for ${exc.exception_date}`}
                          onClick={() => deleteException(exc.id)}
                        >
                          <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
