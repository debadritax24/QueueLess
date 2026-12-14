'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowRight,
  AtSign,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  RefreshCw,
  User,
  Wand2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '@/components/auth/auth-provider';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import {
  checkRegistrationAvailability,
  getAuthCallbackUrl,
  resolveSafeRoleRedirect,
  sanitizeRedirectPath,
} from '@/lib/auth';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isValidIanaTimezoneClient } from '@/lib/utils';

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9._-]{3,30}$/,
      'Username must be 3-30 characters using letters, numbers, ".", "_" or "-"'
    ),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  full_name: z
    .string()
    .trim()
    .refine((v) => v === '' || v.length >= 2, 'Full name must be at least 2 characters')
    .optional(),
  role: z.enum(['customer', 'provider']),
  timezone: z
    .string()
    .trim()
    .refine(isValidIanaTimezoneClient, 'Enter a valid IANA timezone (e.g. Asia/Kolkata)'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

function RegisterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loading: authLoading, profile, refreshAuth, configured, configIssue } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationState, setVerificationState] = useState<{
    email: string;
    username: string;
    redirectTarget: string;
  } | null>(null);
  const [resending, setResending] = useState(false);
  const [sendingMagic, setSendingMagic] = useState(false);

  const safeRedirect = sanitizeRedirectPath(searchParams.get('redirect'));
  const initialRole = searchParams.get('role') === 'provider' ? 'provider' : 'customer';
  const detectedTz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
      : 'Asia/Kolkata';

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: '',
      email: '',
      password: '',
      full_name: '',
      role: initialRole,
      timezone: detectedTz,
    },
  });

  const selectedRole = watch('role');
  const queryRoleParam = searchParams.get('role');

  useEffect(() => {
    if (queryRoleParam === 'provider' || queryRoleParam === 'customer') {
      setValue('role', queryRoleParam);
    }
  }, [queryRoleParam, setValue]);

  useEffect(() => {
    if (!authLoading && profile && !verificationState) {
      router.replace(resolveSafeRoleRedirect(safeRedirect, profile.role));
    }
  }, [authLoading, profile, verificationState, safeRedirect, router]);

  const onSubmit = async (values: RegisterFormValues) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast.error(configIssue || 'Configure Supabase keys in root .env to register live accounts.');
      return;
    }

    const normalizedUsername = values.username.trim().toLowerCase();
    const normalizedEmail = values.email.trim().toLowerCase();
    const displayFullName = values.full_name?.trim() || normalizedUsername;
    const postAuthDestination = resolveSafeRoleRedirect(safeRedirect, values.role);

    setSubmitting(true);
    setFormError(null);

    try {
      const availability = await checkRegistrationAvailability({
        email: normalizedEmail,
        username: normalizedUsername,
      });

      if (!availability.emailAvailable) {
        const msg = 'This email is already registered. Please sign in or use Forget Password.';
        setError('email', { type: 'manual', message: msg });
        setFormError(msg);
        toast.error(msg);
        return;
      }

      if (!availability.usernameAvailable) {
        const msg = 'This username is already taken. Please choose another username.';
        setError('username', { type: 'manual', message: msg });
        setFormError(msg);
        toast.error(msg);
        return;
      }

      const emailRedirectTo = getAuthCallbackUrl(postAuthDestination);

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: values.password,
        options: {
          emailRedirectTo,
          data: {
            username: normalizedUsername,
            full_name: displayFullName,
            role: values.role,
            timezone: values.timezone,
          },
        },
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes('already registered') || lower.includes('already exists')) {
          const msg = 'This email is already registered. Sign in instead or recover via magic link.';
          setError('email', { type: 'manual', message: msg });
          setFormError(msg);
          toast.error(msg);
          return;
        }
        setFormError(error.message);
        toast.error(error.message);
        return;
      }

      // Supabase returns an empty identities array when signing up with an existing email
      // while email confirmation is enabled (to protect against account enumeration).
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        const msg = 'This email is already registered. Please sign in or use Forget Password.';
        setError('email', { type: 'manual', message: msg });
        setFormError(msg);
        toast.error(msg);
        return;
      }

      if (!data.session) {
        setVerificationState({
          email: normalizedEmail,
          username: normalizedUsername,
          redirectTarget: postAuthDestination,
        });
        toast.success(`Verification link sent to ${normalizedEmail}`);
        return;
      }

      await refreshAuth(data.session, { force: true });
      toast.success('Account created! Welcome to QueueLess.');
      router.push(postAuthDestination);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!verificationState) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: verificationState.email,
        options: {
          emailRedirectTo: getAuthCallbackUrl(verificationState.redirectTarget),
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Verification email re-sent to ${verificationState.email}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to resend verification email');
    } finally {
      setResending(false);
    }
  };

  const handleSendMagicLink = async () => {
    if (!verificationState) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setSendingMagic(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: verificationState.email,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: getAuthCallbackUrl(verificationState.redirectTarget),
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Magic authentication link sent to ${verificationState.email}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send magic link');
    } finally {
      setSendingMagic(false);
    }
  };

  if (verificationState) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-lg items-center px-4 py-16">
        <Card className="w-full rounded-3xl p-1 sm:p-2">
          <CardHeader className="space-y-3">
            <BrandLogo size="sm" />
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <CardTitle className="font-serif text-3xl font-normal tracking-tight">
              Verify your registered email
            </CardTitle>
            <CardDescription>
              We sent an authentication &amp; verification link to{' '}
              <strong className="text-foreground">{verificationState.email}</strong> for{' '}
              <span className="font-mono text-foreground">@{verificationState.username}</span>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              Open the verification link in your inbox to confirm your email and sign in directly to
              your QueueLess dashboard.
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={resending}
                onClick={handleResendVerification}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {resending ? 'Sending...' : 'Resend verification'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                disabled={sendingMagic}
                onClick={handleSendMagicLink}
              >
                <Wand2 className="h-3.5 w-3.5" />
                {sendingMagic ? 'Sending...' : 'Send magic link'}
              </Button>
            </div>

            <Button variant="default" className="w-full" asChild>
              <Link
                href={
                  safeRedirect
                    ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
                    : '/login'
                }
              >
                Continue to Sign in
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-lg items-center px-4 py-14">
      <Card className="w-full rounded-3xl p-1 sm:p-2">
        <CardHeader className="space-y-2">
          <p className="type-label">Create Account</p>
          <CardTitle className="font-serif text-3xl font-normal tracking-tight">
            Create your QueueLess account
          </CardTitle>
          <CardDescription>
            Register with a unique username, unregistered email, and password. We&apos;ll send a
            verification link to activate your account.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {configIssue && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{configIssue}</span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue('role', 'customer')}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  selectedRole === 'customer'
                    ? 'border-accent bg-accent/10 text-foreground'
                    : 'border-border bg-card text-foreground hover:bg-secondary'
                }`}
              >
                <div className="text-sm font-semibold">Customer</div>
                <div className="text-xs text-muted-foreground">Discover &amp; book slots</div>
              </button>
              <button
                type="button"
                onClick={() => setValue('role', 'provider')}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  selectedRole === 'provider'
                    ? 'border-accent bg-accent/10 text-foreground'
                    : 'border-border bg-card text-foreground hover:bg-secondary'
                }`}
              >
                <div className="text-sm font-semibold">Service Provider</div>
                <div className="text-xs text-muted-foreground">Manage services &amp; bookings</div>
              </button>
            </div>

            <FormField
              id="reg-username"
              label="Username"
              error={errors.username?.message}
              hint="3-30 lowercase characters (letters, numbers, ., _, -)"
            >
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="reg-username"
                  autoComplete="username"
                  placeholder="ananya_sharma"
                  className="pl-10"
                  {...register('username')}
                />
              </div>
            </FormField>

            <FormField id="reg-email" label="Unregistered Email" error={errors.email?.message}>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  placeholder="ananya@example.in"
                  className="pl-10"
                  {...register('email')}
                />
              </div>
            </FormField>

            <FormField id="reg-password" label="Password" error={errors.password?.message}>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  className="pl-10 pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="reg-full-name"
                label="Full Name (optional)"
                error={errors.full_name?.message}
              >
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="reg-full-name"
                    autoComplete="name"
                    placeholder="Ananya Sharma"
                    className="pl-10"
                    {...register('full_name')}
                  />
                </div>
              </FormField>

              <FormField id="reg-timezone" label="Timezone (IANA)" error={errors.timezone?.message}>
                <Input id="reg-timezone" {...register('timezone')} />
              </FormField>
            </div>

            <Button
              type="submit"
              variant="default"
              size="lg"
              className="w-full"
              disabled={submitting || !configured}
            >
              {submitting ? 'Creating account...' : 'Create Account & Send Verification'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link
                href={safeRedirect ? `/login?redirect=${encodeURIComponent(safeRedirect)}` : '/login'}
                className="font-medium text-[#850E35] hover:underline dark:text-[#EE6983]"
              >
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
    <Suspense
      fallback={<div className="p-12 text-center text-sm text-muted-foreground">Loading...</div>}
    >
      <RegisterInner />
    </Suspense>
  );
}
