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
import { apiRequest } from '@/lib/api';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/api';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth, configured } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast.error('Configure Supabase keys in the root .env file first.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });
      if (error) {
        toast.error(error.message);
        return;
      }

      await refreshAuth();
      const me = await apiRequest<{ profile: Profile }>('/auth/me', { auth: true });
      const redirectParam = searchParams.get('redirect');
      toast.success(`Welcome back, ${me.data.profile.full_name}`);

      if (redirectParam) {
        router.push(redirectParam);
      } else if (me.data.profile.role === 'admin') {
        router.push('/admin');
      } else if (me.data.profile.role === 'provider') {
        router.push('/provider');
      } else {
        router.push('/dashboard/appointments');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center px-4 py-16">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="font-serif text-3xl font-normal tracking-tight">
            Sign in to QueueLess
          </CardTitle>
          <CardDescription>
            Access your appointments, provider studio, or admin console.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@example.in" {...register('email')} />
              {errors.email && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" {...register('password')} />
              {errors.password && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.password.message}</p>}
            </div>

            <Button type="submit" variant="default" className="w-full" disabled={submitting || !configured}>
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              New to QueueLess?{' '}
              <Link href="/register" className="font-medium text-accent hover:underline">
                Create an account
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-muted-foreground">Loading...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
