'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarCheck2, ShieldCheck, Store } from 'lucide-react';
import { SignInCard } from '@/components/auth/sign-in-card';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const ROLE_HIGHLIGHTS = [
  {
    icon: CalendarCheck2,
    title: 'Customers',
    description: 'Book verified IST slots, track live statuses, and reschedule without fees.',
  },
  {
    icon: Store,
    title: 'Service Providers',
    description: 'Manage services, buffer gaps, split weekly shifts, and holiday overrides.',
  },
  {
    icon: ShieldCheck,
    title: 'Platform Admins',
    description: 'Approve local listings, inspect platform metrics, and triage user reports.',
  },
] as const;

function LoginPageInner() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const error = searchParams.get('error');
  const resetSuccess = searchParams.get('reset') === 'success';
  const modeParam = searchParams.get('mode');
  const showForget = modeParam === 'forgot' || modeParam === 'reset';
  const recoveryMode = modeParam === 'reset' ? 'reset' : 'magic';

  return (
    <div className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-6xl items-center px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="grid w-full gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left Editorial Brand & Role Highlights Panel */}
        <aside className="relative hidden overflow-hidden rounded-3xl hero-aurora-bg p-8 text-white shadow-elevated lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-2xl border border-white/[0.08]"
          >
            <span className="absolute -left-[3px] -top-[3px] h-1.5 w-1.5 bg-white/80" />
            <span className="absolute -right-[3px] -top-[3px] h-1.5 w-1.5 bg-white/80" />
            <span className="absolute -bottom-[3px] -left-[3px] h-1.5 w-1.5 bg-white/80" />
            <span className="absolute -bottom-[3px] -right-[3px] h-1.5 w-1.5 bg-white/80" />
          </div>

          <div className="relative z-10 space-y-6">
            <BrandLogo inverted />

            <div className="space-y-3 pt-2">
              <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-[#FFF5E4]">
                QueueLess India &middot; IST Scheduling
              </span>
              <h1 className="font-serif text-3xl font-normal leading-[1.1] tracking-[-0.02em] text-white xl:text-[2.35rem]">
                Welcome back to calmer scheduling.
              </h1>
              <p className="text-sm leading-relaxed text-zinc-200/85">
                Sign in with your username or email and password to jump straight into your
                QueueLess dashboard.
              </p>
            </div>
          </div>

          <div className="relative z-10 my-8 space-y-3">
            {ROLE_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/[0.07] p-3.5 backdrop-blur-sm"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF5E4] text-[#850E35]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-[#FFF5E4]">{item.title}</div>
                    <p className="text-xs leading-relaxed text-zinc-200/80">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-[11px] text-zinc-300/85">
            <span>Conflict-free PostgreSQL locks</span>
            <span>Supabase Auth</span>
          </div>
        </aside>

        {/* Right Sign-In Card */}
        <div className="flex items-center lg:col-span-7">
          <Card className="w-full rounded-3xl border-border/90 p-1 sm:p-2">
            <CardHeader className="space-y-2 pb-4">
              <p className="type-label">Sign In</p>
              <CardTitle className="font-serif text-3xl font-normal tracking-tight sm:text-[2.15rem]">
                Sign in to QueueLess
              </CardTitle>
              <CardDescription>
                Enter your username or registered email and password, or recover access with a
                magic link.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <SignInCard
                redirectTo={redirect}
                initialError={error}
                resetSuccess={resetSuccess}
                initialShowForgetCard={showForget}
                initialRecoveryMode={recoveryMode}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-6xl items-center justify-center p-12 text-sm text-muted-foreground">
          Loading sign-in...
        </div>
      }
    >
      <LoginPageInner />
    </Suspense>
  );
}
