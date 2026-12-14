'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { ProviderNav } from '@/components/navigation/provider-nav';
import { EmptyState, LoadingCards } from '@/components/shared/state-panels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { ServiceItem } from '@/types/api';

export default function ProviderServicesPage() {
  const { provider } = useAuth();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [description, setDescription] = useState('');
  const [durationStr, setDurationStr] = useState('30');
  const [bufferStr, setBufferStr] = useState('0');
  const [priceDollars, setPriceDollars] = useState('499.00');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadServices = useCallback(async () => {
    if (!provider) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<ServiceItem[]>('/provider/services', { auth: true });
      setServices(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load services');
    } finally {
      setLoading(false);
    }
  }, [provider]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory('General');
    setDescription('');
    setDurationStr('30');
    setBufferStr('0');
    setPriceDollars('499.00');
    setIsActive(true);
    setDialogOpen(true);
  };

  const openEdit = (svc: ServiceItem) => {
    setEditing(svc);
    setName(svc.name);
    setCategory(svc.category);
    setDescription(svc.description ?? '');
    setDurationStr(String(svc.duration_minutes));
    setBufferStr(String(svc.buffer_minutes));
    setPriceDollars((svc.price_cents / 100).toFixed(2));
    setIsActive(svc.is_active);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedCat = category.trim();
    const parsedPrice = Number(priceDollars);
    const parsedDuration = Number(durationStr);
    const parsedBuffer = Number(bufferStr);
    if (trimmedName.length < 2) {
      toast.error('Service name must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(parsedDuration) || parsedDuration < 5 || parsedDuration > 480) {
      toast.error('Duration must be between 5 and 480 minutes.');
      return;
    }
    if (!Number.isFinite(parsedBuffer) || parsedBuffer < 0 || parsedBuffer > 120) {
      toast.error('Buffer must be between 0 and 120 minutes.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      toast.error('Enter a valid non-negative price.');
      return;
    }
    setSaving(true);
    const priceCents = Math.round(parsedPrice * 100);
    const body = {
      name: trimmedName,
      category: trimmedCat || 'General',
      description: description.trim() || null,
      duration_minutes: Math.round(parsedDuration),
      buffer_minutes: Math.round(parsedBuffer),
      price_cents: priceCents,
      is_active: isActive,
    };

    try {
      if (editing) {
        await apiRequest(`/provider/services/${editing.id}`, {
          method: 'PATCH',
          auth: true,
          body: JSON.stringify(body),
        });
        toast.success('Service updated.');
      } else {
        await apiRequest('/provider/services', {
          method: 'POST',
          auth: true,
          body: JSON.stringify(body),
        });
        toast.success('Service created.');
      }
      setDialogOpen(false);
      await loadServices();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (svc: ServiceItem) => {
    if (typeof window !== 'undefined' && !window.confirm(`Delete "${svc.name}"?`)) {
      return;
    }
    setDeletingId(svc.id);
    try {
      await apiRequest(`/provider/services/${svc.id}`, { method: 'DELETE', auth: true });
      toast.success('Service deleted.');
      await loadServices();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['provider']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="type-page-heading">Manage Services</h1>
            <p className="type-small">
              Configure appointment duration, cleanup buffer, pricing, and availability.
            </p>
          </div>
          <Button onClick={openCreate} disabled={!provider || provider.approval_status === 'rejected'}>
            <Plus className="h-4 w-4" /> Add Service
          </Button>
        </div>

        <ProviderNav />

        {!provider ? (
          <EmptyState
            title="Complete business onboarding first"
            description="Set up your business profile on the Provider Overview page before adding services."
            action={
              <Button asChild>
                <Link href="/provider">Go to Onboarding</Link>
              </Button>
            }
          />
        ) : loading ? (
          <LoadingCards count={3} />
        ) : services.length === 0 ? (
          <EmptyState
            title="No services created yet"
            description="Create at least one active service so customers can pick slots and book with you."
            action={<Button onClick={openCreate}>Create First Service</Button>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((svc) => (
              <Card key={svc.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant={svc.is_active ? 'success' : 'secondary'}>
                      {svc.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    <span className="font-semibold">
                      {formatCurrency(svc.price_cents, svc.currency)}
                    </span>
                  </div>
                  <CardTitle className="pt-2">{svc.name}</CardTitle>
                  <CardDescription>{svc.category}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {svc.description || 'No description provided.'}
                  </p>
                  <div className="text-xs text-muted-foreground">
                    Duration: <strong>{svc.duration_minutes}m</strong> • Buffer:{' '}
                    <strong>{svc.buffer_minutes}m</strong>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(svc)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={deletingId === svc.id}
                      aria-label={`Delete ${svc.name}`}
                      onClick={() => handleDelete(svc)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Service' : 'New Service'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Service Name</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input required value={category} onChange={(e) => setCategory(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Price (INR)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={priceDollars}
                  onChange={(e) => setPriceDollars(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Duration (minutes, 5–480)</Label>
                <Input
                  type="number"
                  min={5}
                  max={480}
                  required
                  value={durationStr}
                  onChange={(e) => setDurationStr(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Buffer (minutes, 0–120)</Label>
                <Input
                  type="number"
                  min={0}
                  max={120}
                  required
                  value={bufferStr}
                  onChange={(e) => setBufferStr(e.target.value)}
                />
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
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Service is active and bookable
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Service'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </RoleGuard>
  );
}
