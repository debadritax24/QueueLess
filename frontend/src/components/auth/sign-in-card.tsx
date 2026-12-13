'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  User,
  UserPlus,
  Wand2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '@/components/auth-provider';
import { DemoAccountsPanel } from '@/components/auth/demo-accounts-panel';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import {
  getDefaultDashboardPath,
  resolveLoginEmail,
  sanitizeRedirectPath,
  type DemoAccountOption,
} from '@/lib/auth';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

const signInSchema = z.object({
  identifier: z.string().trim().min(2, 'Enter your username or registered email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const recoverySchema = z.object({
  email: z.string().trim().email('Enter your registered email address'),
});

type SignInFormValues = z.infer<typeof signInSchema>;
type RecoveryFormValues = z.infer<typeof recoverySchema>;
type RecoveryDeliveryMode = 'magic' | 'reset';

export interface SignInCardProps {
  redirectTo?: string | null;
  initialError?: string | null;
  resetSuccess?: boolean;
  initialShowForgetCard?: boolean;
  compact?: boolean;
  onSuccess?: () => void;
  onNavigate?: () => void;
}

function mapSupabaseLoginError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('invalid api key') || lower.includes('apikey')) {
    return `${rawMessage} — Check NEXT_PUBLIC_SUPABASE_ANON_KEY in root .env and restart the dev server.`;
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect username/email or password. Check your details or use the Forget Password card below.';
  }
  if (lower.includes('signups not allowed for otp')) {
    return 'No registered account was found for that email address.';
  }
  return rawMessage;
}

export function SignInCard({
  redirectTo,
  initialError = null,
  resetSuccess = false,
  initialShowForgetCard = false,
  compact = false,
  onSuccess,
  onNavigate,
}: SignInCardProps) {
  const router = useRouter();
  const {
    loading: authLoading,
    configured,
    configIssue,
    profile,
    refreshAuth,
    signOut,
  } = useAuth();

  const safeRedirect = sanitizeRedirectPath(redirectTo);

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [formError, setFormError] = useState<string | null>(initialError);
  const [needsConfirmationEmail, setNeedsConfirmationEmail] = useState<string | null>(null);

  const [forgetOpen, setForgetOpen] = useState(initialShowForgetCard);
  const [recoveryMode, setRecoveryMode] = useState<RecoveryDeliveryMode>('magic');
  const [sendingRecovery, setSendingRecovery] = useState(false);
  const [recoverySentTo, setRecoverySentTo] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const justSignedInRef = useRef(false);

  const signInForm = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { identifier: '', password: '' },
  });

  const recoveryForm = useForm<RecoveryFormValues>({
    resolver: zodResolver(recoverySchema),
    defaultValues: { email: '' },
  });

  useEffect(() => {
    if (initialError) {
      setFormError(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    if (initialShowForgetCard) {
      setForgetOpen(true);
    }
  }, [initialShowForgetCard]);

  useEffect(() => {
    if (!compact && !authLoading && profile && !justSignedInRef.current) {
      router.replace(safeRedirect ?? getDefaultDashboardPath(profile.role));
    }
  }, [compact, authLoading, profile, safeRedirect, router]);

  const handleSignInSubmit = async (values: SignInFormValues) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      const msg = configIssue || 'Configure Supabase keys in the root .env file first.';
      setFormError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setNeedsConfirmationEmail(null);

    try {
      const resolvedEmail = await resolveLoginEmail(values.identifier);
      const { error } = await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password: values.password,
      });

      if (error) {
        const friendly = mapSupabaseLoginError(error.message);
        setFormError(friendly);
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setNeedsConfirmationEmail(resolvedEmail);
        }
        toast.error(friendly);
        return;
      }

      justSignedInRef.current = true;
      const authResult = await refreshAuth();

      if (!authResult.profile) {
        justSignedInRef.current = false;
        const profileErr =
          authResult.error ||
          'Signed in with Supabase, but unable to load your QueueLess profile.';
        setFormError(profileErr);
        toast.error(profileErr);
        return;
      }

      toast.success(`Welcome back, ${authResult.profile.full_name}`);
      onSuccess?.();
      const destination = safeRedirect ?? getDefaultDashboardPath(authResult.profile.role);
      router.push(destination);
      router.refresh();
    } catch (err) {
      justSignedInRef.current = false;
      const msg = err instanceof Error ? err.message : 'Unable to sign in';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoverySubmit = async (values: RecoveryFormValues) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      const msg = configIssue || 'Configure Supabase keys in the root .env file first.';
      setRecoveryError(msg);
      toast.error(msg);
      return;
    }

    setSendingRecovery(true);
    setRecoveryError(null);
    setRecoverySentTo(null);

    try {
      const normalizedEmail = values.email.trim().toLowerCase();
      if (recoveryMode === 'magic') {
        const nextTarget = safeRedirect ?? '/dashboard';
        const { error } = await supabase.auth.signInWithOtp({
          email: normalizedEmail,
          options: {
            shouldCreateUser: false,
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
              nextTarget
            )}`,
          },
        });
        if (error) {
          const friendly = mapSupabaseLoginError(error.message);
          setRecoveryError(friendly);
          toast.error(friendly);
          return;
        }
        setRecoverySentTo(normalizedEmail);
        toast.success(`Magic link sent to ${normalizedEmail}`);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (error) {
          const friendly = mapSupabaseLoginError(error.message);
          setRecoveryError(friendly);
          toast.error(friendly);
          return;
        }
        setRecoverySentTo(normalizedEmail);
        toast.success(`Password reset magic link sent to ${normalizedEmail}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send magic link';
      setRecoveryError(msg);
      toast.error(msg);
    } finally {
      setSendingRecovery(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!needsConfirmationEmail) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setResendingEmail(true);
    try {
      const nextTarget = safeRedirect ?? '/dashboard';
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: needsConfirmationEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
            nextTarget
          )}`,
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Verification link sent to ${needsConfirmationEmail}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not resend verification email');
    } finally {
      setResendingEmail(false);
    }
  };

  const handleSelectDemo = (account: DemoAccountOption, password: string) => {
    setFormError(null);
    setNeedsConfirmationEmail(null);
    signInForm.setValue('identifier', account.email, { shouldValidate: true });
    signInForm.setValue('password', password, { shouldValidate: true });
    recoveryForm.setValue('email', account.email);
    toast.info(`Filled ${account.badge} demo credentials (@${account.username}).`);
  };

  const toggleForgetCard = () => {
    const typed = signInForm.getValues('identifier').trim();
    if (typed.includes('@') && !recoveryForm.getValues('email')) {
      recoveryForm.setValue('email', typed);
    }
    setRecoveryError(null);
    setForgetOpen((prev) => !prev);
  };

  if (!authLoading && profile && !justSignedInRef.current) {
    const destination = safeRedirect ?? getDefaultDashboardPath(profile.role);
    return (
      <div className="space-y-4 py-2 text-center">
        <div className="space-y-1.5">
          <h3 className="font-serif text-2xl font-normal text-foreground">
            You&apos;re already signed in
          </h3>
          <p className="text-sm text-muted-foreground">
            Signed in as <strong className="text-foreground">{profile.full_name}</strong> (
            <span className="capitalize">{profile.role}</span>).
          </p>
        </div>
        <div className="space-y-2.5 pt-2">
          <Button
            type="button"
            variant="default"
            size="lg"
            className="w-full"
            onClick={() => {
              onSuccess?.();
              router.replace(destination);
            }}
          >
            Go to Dashboard
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={async () => {
              await signOut();
              toast.success('Signed out. You can sign in with another account.');
            }}
          >
            Sign out &amp; switch account
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {configIssue && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{configIssue}</span>
        </div>
      )}

      {resetSuccess && !formError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Your password was updated. Sign in below with your new password.</span>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{formError}</span>
          </div>
          {needsConfirmationEmail && (
            <div className="pl-6">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={resendingEmail}
                onClick={handleResendConfirmation}
              >
                {resendingEmail ? 'Sending...' : 'Resend verification email'}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Primary Username / Email + Password Form */}
      <form
        onSubmit={signInForm.handleSubmit(handleSignInSubmit)}
        className="space-y-4"
        noValidate
      >
        <FormField
          id="login-identifier"
          label="Username or Email"
          error={signInForm.formState.errors.identifier?.message}
        >
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-identifier"
              type="text"
              autoComplete="username"
              placeholder="username or you@example.in"
              className="pl-10"
              {...signInForm.register('identifier')}
            />
          </div>
        </FormField>

        <FormField
          id="login-password"
          label="Password"
          error={signInForm.formState.errors.password?.message}
        >
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              className="pl-10 pr-10"
              {...signInForm.register('password')}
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

        <Button
          type="submit"
          variant="default"
          size="lg"
          className="w-full"
          disabled={submitting || !configured}
        >
          {submitting ? 'Verifying login...' : 'Sign in to Dashboard'}
          {!submitting && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      {/* Dedicated Forget Password Card (Magic Link to Registered Email) */}
      <div
        aria-label="Forget password card"
        className="rounded-2xl border border-border bg-surface-subtle/80 p-4 transition-colors"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <KeyRound className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <h3 className="text-xs font-semibold text-foreground">Forget Password</h3>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Enter your registered email to receive a magic link in your inbox.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggleForgetCard}
            aria-expanded={forgetOpen}
            className="shrink-0 text-xs font-semibold text-accent hover:text-accent"
          >
            {forgetOpen ? 'Hide' : 'Recover'}
          </Button>
        </div>

        {forgetOpen && (
          <div className="mt-3.5 border-t border-border/70 pt-3.5 space-y-3">
            <div
              role="tablist"
              aria-label="Recovery link type"
              className="inline-flex rounded-full border border-border bg-card p-0.5 text-[11px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={recoveryMode === 'magic'}
                onClick={() => {
                  setRecoveryMode('magic');
                  setRecoverySentTo(null);
                  setRecoveryError(null);
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-colors',
                  recoveryMode === 'magic'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Wand2 className="h-3 w-3" />
                Magic sign-in link
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={recoveryMode === 'reset'}
                onClick={() => {
                  setRecoveryMode('reset');
                  setRecoverySentTo(null);
                  setRecoveryError(null);
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-colors',
                  recoveryMode === 'reset'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <KeyRound className="h-3 w-3" />
                Reset password link
              </button>
            </div>

            {recoveryError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{recoveryError}</span>
              </div>
            )}

            {recoverySentTo ? (
              <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Magic link sent!</span>
                </div>
                <p className="leading-relaxed opacity-90">
                  Check <strong>{recoverySentTo}</strong> for your QueueLess magic link to{' '}
                  {recoveryMode === 'magic'
                    ? 'authenticate directly into your dashboard.'
                    : 'set a new password.'}
                </p>
                <button
                  type="button"
                  onClick={() => setRecoverySentTo(null)}
                  className="text-[11px] font-semibold underline"
                >
                  Send to another email
                </button>
              </div>
            ) : (
              <form
                onSubmit={recoveryForm.handleSubmit(handleRecoverySubmit)}
                className="space-y-2.5"
                noValidate
              >
                <FormField
                  id="forget-email"
                  label="Registered email address"
                  error={recoveryForm.formState.errors.email?.message}
                >
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="forget-email"
                      type="email"
                      autoComplete="email"
                      placeholder="registered@example.in"
                      className="pl-10"
                      {...recoveryForm.register('email')}
                    />
                  </div>
                </FormField>

                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  disabled={sendingRecovery || !configured}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {sendingRecovery
                    ? 'Sending magic link...'
                    : recoveryMode === 'magic'
                    ? 'Send magic link to email'
                    : 'Send password reset link'}
                </Button>
              </form>
            )}
          </div>
        )}
      </div>

      {!compact && (
        <DemoAccountsPanel onSelect={handleSelectDemo} disabled={!configured || submitting} />
      )}

      {/* New Account Section / Button */}
      <div className="space-y-2.5 border-t border-border/70 pt-4">
        <p className="text-center text-xs text-muted-foreground">
          New to QueueLess? Register with an email, password &amp; username.
        </p>
        <Button variant="outline" size="lg" className="w-full" asChild>
          <Link
            href={
              safeRedirect
                ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
                : '/register'
            }
            onClick={onNavigate}
          >
            <UserPlus className="h-4 w-4" />
            Create new account
          </Link>
        </Button>
      </div>
    </div>
  );
}
