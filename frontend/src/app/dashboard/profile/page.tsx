'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGuard } from '@/components/auth/role-guard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError, apiRequest } from '@/lib/api';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isValidIanaTimezoneClient } from '@/lib/utils';

const USERNAME_REGEX = /^[a-z0-9._-]{3,30}$/;

export default function CustomerProfilePage() {
  const { profile, refreshAuth } = useAuth();
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username ?? '');
      setFullName(profile.full_name);
      setPhone(profile.phone ?? '');
      setTimezone(profile.timezone);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedUsername = username.trim().toLowerCase();
    const trimmedName = fullName.trim();
    const trimmedTz = timezone.trim();

    if (normalizedUsername && !USERNAME_REGEX.test(normalizedUsername)) {
      toast.error('Username must be 3-30 characters (letters, numbers, ., _, -).');
      return;
    }
    if (trimmedName.length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }
    if (!isValidIanaTimezoneClient(trimmedTz)) {
      toast.error('Enter a valid IANA timezone (e.g. Asia/Kolkata).');
      return;
    }

    setSaving(true);
    const payload = {
      ...(normalizedUsername ? { username: normalizedUsername } : {}),
      full_name: trimmedName,
      phone: phone.trim() || null,
      timezone: trimmedTz,
    };

    try {
      await apiRequest('/auth/me', {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify(payload),
      });
      await refreshAuth(undefined, { force: true });
      toast.success('Profile updated.');
    } catch (err) {
      const isBackendUnavailable =
        !(err instanceof ApiClientError) || err.status >= 500;
      const supabase = isBackendUnavailable ? getSupabaseBrowserClient() : null;

      if (supabase && profile) {
        const { error: dbErr } = await supabase
          .from('profiles')
          .update(payload)
          .eq('id', profile.id);

        if (!dbErr) {
          await refreshAuth(undefined, { force: true });
          toast.success('Profile updated.');
          return;
        }
        toast.error(dbErr.message || 'Update failed');
        return;
      }

      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['customer', 'provider', 'admin']}>
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="type-page-heading">Profile Settings</h1>
          <p className="type-small">Manage your personal contact information and timezone.</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Personal Details</CardTitle>
            <CardDescription>Keep your name, phone number, and local timezone updated.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input value={profile?.email ?? ''} disabled />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ananya_sharma"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="full-name">Full Name</Label>
                <Input
                  id="full-name"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tz">Timezone (IANA)</Label>
                <Input
                  id="tz"
                  required
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </RoleGuard>
  );
}
