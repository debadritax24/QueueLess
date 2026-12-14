'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const BLOG_ARTICLES = [
  {
    id: 'open-scheduling',
    category: 'Clinic Operations',
    date: 'Jan 8, 2026',
    readTime: '5 min read',
    image: '/images/landing/blog-1.svg',
    title: 'Eliminating Waiting Room Bottlenecks in Modern Clinics',
    summary:
      'How neighborhood dental and physio practices across Bengaluru and Mumbai replace chaotic walk-in queues with buffer-aware online scheduling.',
    body: 'Patients expect transparent arrival times rather than crowded reception rooms. By pairing accurate service durations with a 10–15 minute sanitation buffer, Indian clinics cut lobby wait times by over 70% while improving practitioner focus and daily throughput.',
  },
  {
    id: 'buffer-strategies',
    category: 'Studio Growth',
    date: 'Jan 6, 2026',
    readTime: '4 min read',
    image: '/images/landing/blog-2.svg',
    title: '5 Smart Buffer Rules That Keep Salons Running on Time in 2026',
    summary:
      'Practical guidelines for setting split shifts, festival closures, and automatic slot reopening so cancellations never leave empty hours.',
    body: 'Manual paper calendars fail the moment two appointments overlap or a client cancels last minute. Dynamic availability engines recalculate open intervals continuously from weekly shifts and exceptions—turning late cancellations into newly bookable revenue.',
  },
  {
    id: 'atomic-locks',
    category: 'Technology',
    date: 'Jan 3, 2026',
    readTime: '6 min read',
    image: '/images/landing/blog-3.svg',
    title: 'Understanding Atomic Slot Locks: Speed Meets Reliability',
    summary:
      'Inside how PostgreSQL btree_gist exclusion constraints prevent concurrent double-bookings even during peak evening booking rushes.',
    body: 'Checking availability before inserting a row is not enough under real-world concurrency. QueueLess enforces time-range exclusion directly inside the database transaction so conflicting requests fail safely with a clean 409 response while maintaining millisecond latency.',
  },
] as const;

export function BlogAndCtaSection() {
  const { openSignInModal, profile } = useAuth();
  const [activeArticle, setActiveArticle] = useState<(typeof BLOG_ARTICLES)[number] | null>(null);

  return (
    <div className="bg-background">
      {/* Blog Section (00:08 - 00:09) */}
      <section
        id="blog"
        className="min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 border-t border-border/60 snap-start"
      >
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="type-section-heading">Latest from our blog</h2>
              <p className="text-sm text-muted-foreground max-w-md">
                Insights, guides, and stories to help you reclaim wasted waiting time.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveArticle(BLOG_ARTICLES[0])}
              className="inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-foreground hover:text-[#850E35] dark:hover:text-[#EE6983] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Read featured guide <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-7 md:grid-cols-3">
            {BLOG_ARTICLES.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => setActiveArticle(post)}
                className="group text-left space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
              >
                <div className="overflow-hidden rounded-xl border border-border bg-surface-subtle aspect-[16/10]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={post.image}
                    alt={post.title}
                    className="h-full w-full object-cover grayscale transition-all duration-300 group-hover:grayscale-0 group-hover:scale-[1.03]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-semibold text-[#850E35] dark:text-[#EE6983]">
                      {post.category}
                    </span>
                    <span className="text-muted-foreground">{post.date}</span>
                    <span className="text-muted-foreground">&middot;</span>
                    <span className="text-muted-foreground">{post.readTime}</span>
                  </div>

                  <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground group-hover:text-accent transition-colors">
                    {post.title}
                  </h3>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Call-to-Action paired with Footer as final closing slide (00:09 - 00:10) */}
      <section
        id="get-started"
        className="min-h-[54dvh] flex flex-col justify-center pt-20 pb-12 text-center border-t border-border/60 snap-start"
      >
        <div className="mx-auto max-w-2xl px-4 sm:px-6 space-y-7">
          <h2 className="font-serif text-4xl sm:text-5xl font-normal tracking-[-0.025em] leading-[1.08] text-foreground">
            Start your queue-free journey today
          </h2>

          <div>
            <Button
              type="button"
              size="lg"
              variant="default"
              className="px-7"
              onClick={() => openSignInModal()}
            >
              {profile ? 'Go to Dashboard' : 'Get Started'}
            </Button>
          </div>
        </div>
      </section>

      <Dialog open={Boolean(activeArticle)} onOpenChange={(open) => !open && setActiveArticle(null)}>
        <DialogContent className="max-w-lg">
          {activeArticle && (
            <>
              <DialogHeader>
                <div className="text-xs font-semibold text-[#850E35] dark:text-[#EE6983] mb-1">
                  {activeArticle.category} &middot; {activeArticle.date} &middot;{' '}
                  {activeArticle.readTime}
                </div>
                <DialogTitle className="font-serif text-2xl font-normal leading-snug">
                  {activeArticle.title}
                </DialogTitle>
                <DialogDescription>{activeArticle.summary}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm leading-relaxed text-foreground/85">
                <p>{activeArticle.body}</p>
                <div className="pt-2 flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setActiveArticle(null)}>
                    Close
                  </Button>
                  <Button variant="default" size="sm" asChild>
                    <Link href="/explore">Explore QueueLess</Link>
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
