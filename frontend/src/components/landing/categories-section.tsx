import Link from 'next/link';
import {
  ArrowUpRight,
  Dumbbell,
  GraduationCap,
  Layers,
  PawPrint,
  Scissors,
  Sparkles,
  Stethoscope,
  Wrench,
} from 'lucide-react';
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
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#234B38] hover:text-[#193B2A] transition-colors"
          >
            Browse full directory
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:gap-4">
          {SERVICE_CATEGORIES.map((cat) => {
            const Icon = ICON_MAP[cat.iconKey];
            return (
              <Link
                key={cat.id}
                href={buildCategoryHref(cat)}
                className="group flex flex-col justify-between rounded-xl border border-[#E7EAE6] bg-white p-4 sm:p-5 transition-all duration-150 hover:border-[#234B38]/40 hover:bg-[#FBFDFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B38]"
              >
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EEF1ED] text-[#234B38] transition-colors group-hover:bg-[#DDE8DF]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[#737D76] opacity-0 transition-opacity group-hover:opacity-100" />
                </div>

                <div className="mt-5 space-y-1">
                  <h3 className="text-sm sm:text-[15px] font-semibold text-[#19231D]">
                    {cat.label}
                  </h3>
                  <p className="text-xs text-[#737D76]">{cat.subtitle}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
