'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-provider';
import { getDefaultDashboardPath } from '@/lib/auth';
import { cn } from '@/lib/utils';

const PLANS = [
  {
    name: 'Personal',
    subtitle: 'No credit card required',
    price: 'Free forever',
    description:
      'Everything you need to discover verified Indian providers, compare ₹ pricing, and book IST slots cleanly.',
    cta: 'Get Started',
    href: '/register?role=customer',
    highlighted: false,
    tags: ['Patients', 'Students', 'Regulars'],
  },
  {
    name: 'Business',
    subtitle: 'Scale your daily operations',
    price: 'Starts at ₹0',
    description:
      '₹0/mo for launch studios with unlimited services, buffer gaps, split shifts, holiday overrides, and zero double-bookings.',
    cta: 'Start Free Trial',
    href: '/register?role=provider',
    highlighted: true,
    tags: ['Clinics', 'Salons', 'Tutors'],
  },
  {
    name: 'Enterprise',
    subtitle: 'Custom governance at scale',
    price: "Let's chat",
    description:
      'Multi-branch oversight, admin approval queues, activity report triage, and dedicated compliance support.',
    cta: 'Contact Sales',
    href: '/contact',
    highlighted: false,
    tags: ['Polyclinics', 'Academies', 'Chains'],
  },
] as const;

export function PricingSection() {
  const { profile, loading } = useAuth();
  const dashboardHref = getDefaultDashboardPath(profile?.role);

  return (
    <section
      id="pricing"
      className="bg-background min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 snap-start"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-9">
        {/* Top Trust Strip & Centered Heading (00:06) */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2.5">
            <div className="flex -space-x-2">
              {['/images/landing/leader-1.jpg', '/images/landing/leader-2.jpg', '/images/landing/leader-3.jpg'].map(
                (src, idx) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={src}
                    src={src}
                    alt={`Provider avatar ${idx + 1}`}
                    className="h-6 w-6 rounded-full border-2 border-background object-cover"
                  />
                )
              )}
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              Trusted by 500+ Indian businesses
            </span>
          </div>

          <h2 className="type-section-heading">Plans that grow with you</h2>
        </div>

        {/* Three Pricing Cards (00:06 - 00:07) */}
        <div className="grid gap-6 lg:grid-cols-3 items-stretch">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={cn(
                'flex flex-col justify-between rounded-2xl border p-7 transition-all',
                plan.highlighted
                  ? 'border-foreground/80 bg-card shadow-elevated ring-1 ring-foreground/15'
                  : 'border-border bg-card shadow-calm'
              )}
            >
              <div className="space-y-5">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">{plan.name}</h3>
                  <p className="text-xs text-muted-foreground">{plan.subtitle}</p>
                </div>

                <div className="font-serif text-3xl sm:text-[2.25rem] font-normal tracking-[-0.02em] text-foreground">
                  {plan.price}
                </div>

                <p className="text-xs sm:text-[13px] leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>

                {plan.name === 'Personal' ? (
                  <Link
                    href={!loading && profile ? dashboardHref : plan.href}
                    className={cn(
                      'inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      'border border-border bg-surface-subtle text-foreground hover:bg-secondary'
                    )}
                  >
                    <span>{!loading && profile ? 'Go to Dashboard' : plan.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <Link
                    href={plan.href}
                    className={cn(
                      'inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      plan.highlighted
                        ? 'bg-primary text-primary-foreground hover:opacity-90'
                        : 'border border-border bg-surface-subtle text-foreground hover:bg-secondary'
                    )}
                  >
                    <span>{plan.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              <div className="mt-8 border-t border-border/70 pt-4 space-y-2">
                <p className="text-[11px] text-muted-foreground">Preferred by:</p>
                <div className="flex flex-wrap gap-2">
                  {plan.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-secondary px-2.5 py-1 text-[11px] font-medium text-foreground/80"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
