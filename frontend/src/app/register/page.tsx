'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['customer', 'provider']),
  timezone: z.string().min(1),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

function RegisterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth, configured } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const initialRole = searchParams.get('role') === 'provider' ? 'provider' : 'customer';
  const detectedTz =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' : 'UTC';

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: initialRole,
      timezone: detectedTz,
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values: RegisterFormValues) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast.error('Configure Supabase keys in frontend/.env.local to register live accounts.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: {
            full_name: values.full_name,
            role: values.role,
            timezone: values.timezone,
          },
        },
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      if (!data.session) {
        toast.success('Account created! Please confirm your email before signing in.');
        router.push('/login');
        return;
      }

      await refreshAuth();
      toast.success('Welcome to QueueLess!');
      router.push(values.role === 'provider' ? '/provider' : '/explore');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-lg items-center px-4 py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="font-display text-2xl font-medium">
            Create your QueueLess account
          </CardTitle>
          <CardDescription>
            Choose whether you want to book services or manage a business calendar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!configured && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Supabase keys are not configured in <code>frontend/.env.local</code> yet. Add your
              project URL &amp; anon key to enable live signups.
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue('role', 'customer')}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  selectedRole === 'customer'
                    ? 'border-[#234B38] bg-[#DDE8DF]/60 text-[#193B2A]'
                    : 'border-[#E7EAE6] bg-white hover:bg-[#EEF1ED]'
                }`}
              >
                <div className="font-semibold text-sm">Customer</div>
                <div className="text-xs text-[#737D76]">Discover &amp; book slots</div>
              </button>
              <button
                type="button"
                onClick={() => setValue('role', 'provider')}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  selectedRole === 'provider'
                    ? 'border-[#234B38] bg-[#DDE8DF]/60 text-[#193B2A]'
                    : 'border-[#E7EAE6] bg-white hover:bg-[#EEF1ED]'
                }`}
              >
                <div className="font-semibold text-sm">Service Provider</div>
                <div className="text-xs text-[#737D76]">Manage services &amp; bookings</div>
              </button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full Name</Label>
              <Input id="full_name" placeholder="Alex Rivera" {...register('full_name')} />
              {errors.full_name && <p className="text-xs text-rose-700">{errors.full_name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="alex@example.com" {...register('email')} />
              {errors.email && <p className="text-xs text-rose-700">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Minimum 8 characters"
                {...register('password')}
              />
              {errors.password && <p className="text-xs text-rose-700">{errors.password.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="timezone">Timezone (IANA)</Label>
              <Input id="timezone" {...register('timezone')} />
            </div>

            <Button type="submit" className="w-full" disabled={submitting || !configured}>
              {submitting ? 'Creating account...' : 'Create Account'}
            </Button>

            <p className="text-center text-sm text-[#737D76]">
              Already have an account?{' '}
              <Link href="/login" className="font-medium text-[#234B38] hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-[#737D76]">Loading...</div>}>
      <RegisterInner />
    </Suspense>
  );
}
