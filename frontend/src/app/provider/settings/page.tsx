'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { ProviderNav } from '@/components/navigation/provider-nav';
import { EmptyState } from '@/components/shared/state-panels';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';
import { isValidIanaTimezoneClient } from '@/lib/utils';
import type { ProviderCategory } from '@/types/api';

export default function ProviderSettingsPage() {
  const { provider, refreshAuth } = useAuth();
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState<ProviderCategory>('clinic');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [autoConfirm, setAutoConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (provider) {
      setBusinessName(provider.business_name);
      setCategory(provider.category);
      setDescription(provider.description ?? '');
      setAddress(provider.address ?? '');
      setCity(provider.city ?? '');
      setPhone(provider.phone ?? '');
      setTimezone(provider.timezone);
      setAutoConfirm(provider.auto_confirm_bookings);
    }
  }, [provider]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessName.trim().length < 2) {
      toast.error('Business name must be at least 2 characters.');
      return;
    }
    if (!isValidIanaTimezoneClient(timezone)) {
      toast.error('Enter a valid IANA timezone (e.g. Asia/Kolkata).');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/provider/profile', {
        method: 'PATCH',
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
      await refreshAuth(undefined, { force: true });
      toast.success('Business settings updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['provider']}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Business Settings</h1>
          <p className="type-small">
            Update public business details, timezone, and booking confirmation mode.
          </p>
        </div>

        <ProviderNav />

        {!provider ? (
          <EmptyState
            title="Complete business onboarding first"
            description="Create your business profile on the Provider Overview page before editing settings."
            action={
              <Button asChild>
                <Link href="/provider">Go to Onboarding</Link>
              </Button>
            }
          />
        ) : (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Business Details</CardTitle>
            <CardDescription>Changes apply immediately to your public profile.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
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
                  <Label>Phone</Label>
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
                Auto-confirm incoming customer bookings
              </label>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </form>
          </CardContent>
        </Card>
        )}
      </div>
    </RoleGuard>
  );
}
