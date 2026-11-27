'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Dumbbell,
  GraduationCap,
  Layers,
  PawPrint,
  RotateCw,
  Scissors,
  Sparkles,
  Stethoscope,
  Wrench,
} from 'lucide-react';
import FlipCard from '@/components/react-bits/FlipCard';
import { SERVICE_CATEGORIES, type CategoryTile } from '@/lib/constants';

const ICON_MAP: Record<CategoryTile['iconKey'], React.ComponentType<{ className?: string }>> = {
  stethoscope: Stethoscope,
  sparkles: Sparkles,
  scissors: Scissors,
  wrench: Wrench,
  dumbbell: Dumbbell,
  'graduation-cap': GraduationCap,
  'paw-print': PawPrint,
  layers: Layers,
};

function buildCategoryHref(cat: CategoryTile): string {
  const params = new URLSearchParams({ category: cat.backendCategory });
  if (cat.queryHint) params.set('q', cat.queryHint);
  return `/explore?${params.toString()}`;
}

export function CategoriesSection() {
  return (
    <section id="categories" className="py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="type-label">Categories</p>
            <h2 className="type-section-heading">Find the right specialist by need</h2>
            <p className="type-small">
              Click or flip any category card to preview popular bookable services.
            </p>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#234B38] hover:text-[#193B2A] transition-colors"
          >
            Browse full directory
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICE_CATEGORIES.map((cat) => {
            const Icon = ICON_MAP[cat.iconKey];
            const href = buildCategoryHref(cat);

            return (
              <FlipCard
                key={cat.id}
                fullWidth
                height={196}
                radius={16}
                background="#FFFFFF"
                color="#19231D"
                shadowColor="#19231D"
                shadowOpacity={0.07}
                tiltMax={7}
                glareOpacity={0.1}
                hoverScale={1.02}
                ariaLabel={`${cat.label} category card. Activate to flip for sample services.`}
                front={
                  <div className="flex h-full flex-col justify-between p-5">
                    <div className="flex items-start justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EEF1ED] text-[#234B38]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#737D76]">
                        <RotateCw className="h-3 w-3" />
                        Flip
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-[15px] font-semibold text-[#19231D]">{cat.label}</h3>
                      <p className="text-xs text-[#737D76]">{cat.subtitle}</p>
                    </div>
                  </div>
                }
                back={
                  <div className="flex h-full flex-col justify-between bg-[#EEF1ED]/60 p-5">
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#234B38]">
                        Popular in {cat.label}
                      </p>
                      <ul className="space-y-1 text-xs text-[#19231D]">
                        {cat.popularServices.map((svc) => (
                          <li key={svc} className="truncate">
                            • {svc}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      href={href}
                      className="inline-flex items-center justify-between rounded-lg bg-[#234B38] px-3 py-2 text-xs font-medium text-white hover:bg-[#193B2A] transition-colors"
                    >
                      <span>Explore {cat.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                }
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
