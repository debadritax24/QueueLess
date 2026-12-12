'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

const SLIDES = [
  { id: 'hero', label: 'Overview' },
  { id: 'features', label: 'Standards' },
  { id: 'capabilities', label: 'Capabilities' },
  { id: 'services', label: 'Services' },
  { id: 'insights', label: 'Insights' },
  { id: 'security', label: 'Reliability' },
  { id: 'leaders', label: 'Leaders' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'faq', label: 'FAQ' },
  { id: 'blog', label: 'Blog' },
  { id: 'get-started', label: 'Get Started' },
] as const;

export function SlideDeckController() {
  const [activeId, setActiveId] = useState<string>('hero');

  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('landing-snap-deck');
    return () => {
      html.classList.remove('landing-snap-deck');
    };
  }, []);

  useEffect(() => {
    const elements = SLIDES.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let best: IntersectionObserverEntry | null = null;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!best || entry.intersectionRatio > best.intersectionRatio) {
              best = entry;
            }
          }
        }
        if (best?.target?.id) {
          setActiveId(best.target.id);
        }
      },
      { threshold: [0.35, 0.55, 0.75] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const activeIdx = Math.max(
    0,
    SLIDES.findIndex((s) => s.id === activeId)
  );

  const jumpTo = (id: string) => {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isOnDarkHero = activeId === 'hero';

  return (
    <nav
      aria-label="Slide navigation"
      className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-2"
    >
      <button
        type="button"
        disabled={activeIdx <= 0}
        onClick={() => jumpTo(SLIDES[Math.max(0, activeIdx - 1)].id)}
        aria-label="Previous slide"
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-full border backdrop-blur-md transition-all disabled:opacity-25',
          isOnDarkHero
            ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
            : 'border-border bg-card/85 text-foreground hover:bg-secondary'
        )}
      >
        <ChevronUp className="h-3.5 w-3.5" />
      </button>

      <div
        className={cn(
          'flex flex-col items-center gap-2 rounded-full border px-2 py-2.5 backdrop-blur-md transition-colors',
          isOnDarkHero
            ? 'border-white/15 bg-black/25'
            : 'border-border bg-card/80 shadow-calm'
        )}
      >
        {SLIDES.map((slide, idx) => {
          const isCurrent = slide.id === activeId;
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => jumpTo(slide.id)}
              aria-label={`Slide ${idx + 1}: ${slide.label}`}
              aria-current={isCurrent ? 'step' : undefined}
              title={`${idx + 1}. ${slide.label}`}
              className="group relative flex h-3 w-3 items-center justify-center focus:outline-none"
            >
              <span
                className={cn(
                  'rounded-full transition-all duration-200',
                  isCurrent
                    ? isOnDarkHero
                      ? 'h-2.5 w-2.5 bg-white scale-110'
                      : 'h-2.5 w-2.5 bg-foreground scale-110'
                    : isOnDarkHero
                    ? 'h-1.5 w-1.5 bg-white/40 group-hover:bg-white/80'
                    : 'h-1.5 w-1.5 bg-muted-foreground/40 group-hover:bg-foreground/80'
                )}
              />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={activeIdx >= SLIDES.length - 1}
        onClick={() => jumpTo(SLIDES[Math.min(SLIDES.length - 1, activeIdx + 1)].id)}
        aria-label="Next slide"
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-full border backdrop-blur-md transition-all disabled:opacity-25',
          isOnDarkHero
            ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
            : 'border-border bg-card/85 text-foreground hover:bg-secondary'
        )}
      >
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
    </nav>
  );
}
