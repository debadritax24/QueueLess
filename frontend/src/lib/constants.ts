import type { ProviderCategory } from '@/types/api';

export interface CategoryTile {
  id: string;
  label: string;
  subtitle: string;
  backendCategory: ProviderCategory;
  queryHint?: string;
  popularServices: string[];
  iconKey:
    | 'stethoscope'
    | 'sparkles'
    | 'scissors'
    | 'wrench'
    | 'dumbbell'
    | 'graduation-cap'
    | 'paw-print'
    | 'layers';
}

export const SERVICE_CATEGORIES: CategoryTile[] = [
  {
    id: 'healthcare',
    label: 'Healthcare',
    subtitle: 'Dental, physio & clinics',
    backendCategory: 'clinic',
    popularServices: ['Dental Checkup • 45m', 'Physio Consult • 30m', 'Wellness Exam • 30m'],
    iconKey: 'stethoscope',
  },
  {
    id: 'beauty-wellness',
    label: 'Beauty & Wellness',
    subtitle: 'Skin care, spa & massage',
    backendCategory: 'salon',
    queryHint: 'Wellness',
    popularServices: ['Facial Treatment • 60m', 'Deep Tissue • 45m', 'Scalp Spa • 45m'],
    iconKey: 'sparkles',
  },
  {
    id: 'hair-salon',
    label: 'Hair & Salon',
    subtitle: 'Cuts, styling & grooming',
    backendCategory: 'salon',
    popularServices: ['Signature Haircut • 45m', 'Beard Trim • 30m', 'Blowout & Style • 45m'],
    iconKey: 'scissors',
  },
  {
    id: 'home-repairs',
    label: 'Home Repairs',
    subtitle: 'Electronics, plumbing & care',
    backendCategory: 'repair',
    popularServices: ['Device Diagnostic • 30m', 'Appliance Check • 45m', 'Hardware Tune • 60m'],
    iconKey: 'wrench',
  },
  {
    id: 'fitness',
    label: 'Fitness',
    subtitle: 'Coaching, pilates & rehab',
    backendCategory: 'fitness',
    popularServices: ['Mobility Screen • 50m', '1-on-1 Coaching • 60m', 'Reformer Pilates • 45m'],
    iconKey: 'dumbbell',
  },
  {
    id: 'education-tutoring',
    label: 'Education & Tutoring',
    subtitle: '1-on-1 academic & prep',
    backendCategory: 'tutor',
    popularServices: ['Calculus Session • 60m', 'CS & Algorithms • 60m', 'Exam Prep • 45m'],
    iconKey: 'graduation-cap',
  },
  {
    id: 'pet-care',
    label: 'Pet Care',
    subtitle: 'Grooming & vet checkups',
    backendCategory: 'other',
    queryHint: 'Pet',
    popularServices: ['Full Grooming • 60m', 'Coat & Nail Trim • 30m', 'Calm Bath • 45m'],
    iconKey: 'paw-print',
  },
  {
    id: 'other-services',
    label: 'Other Services',
    subtitle: 'Consulting & local pros',
    backendCategory: 'other',
    popularServices: ['Advisory Call • 30m', 'Tax Review • 45m', 'Studio Consult • 60m'],
    iconKey: 'layers',
  },
];

export const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Discover',
    description:
      'Browse verified local professionals by service, neighborhood, duration, and transparent pricing.',
    backTitle: 'Verified Marketplace Search',
    backPoints: [
      'Filter by city, category & max duration',
      'Compare upfront prices before booking',
      'Only admin-approved businesses appear live',
    ],
  },
  {
    step: '02',
    title: 'Choose a time',
    description:
      'See real-time open slots calculated directly from working hours, holidays, and active bookings.',
    backTitle: 'Buffer-Aware Slot Engine',
    backPoints: [
      'Reflects weekly shifts & closed exceptions',
      'Past slots & buffers automatically excluded',
      'Displayed clearly in provider timezone',
    ],
  },
  {
    step: '03',
    title: 'Book',
    description:
      'Lock in your appointment cleanly in seconds with zero phone tag, double bookings, or guesswork.',
    backTitle: 'Transactional Slot Guarantee',
    backPoints: [
      'PostgreSQL locks block simultaneous overlaps',
      'Track pending, confirmed & completed history',
      'Cancelling immediately reopens the slot',
    ],
  },
] as const;

export const PLATFORM_BENEFITS = [
  {
    title: 'No endless calls',
    description: 'Skip voicemail and back-and-forth chat messages just to ask what times are free.',
    detail: 'Self-service slot lookup lets customers see live openings 24/7 without calling the front desk.',
  },
  {
    title: 'Clear availability',
    description: 'Every slot reflects live schedule rules, service buffers, and closed dates.',
    detail: 'Weekly working windows and holiday exceptions combine dynamically before slots are shown.',
  },
  {
    title: 'Convenient booking',
    description: 'Compare durations and starting prices side-by-side before picking a time.',
    detail: 'Prices and durations are snapshotted at booking so expectations never change later.',
  },
  {
    title: 'Appointment management',
    description: 'Track approval status, reschedule cleanly, or cancel and release slots instantly.',
    detail: 'Every status transition is logged in an immutable timeline visible to both parties.',
  },
  {
    title: 'Less scheduling confusion',
    description: 'Atomic database locks prevent two customers from ever claiming the same window.',
    detail: 'PostgreSQL GIST exclusion constraints eliminate overlapping appointments at the storage layer.',
  },
  {
    title: 'Better time management',
    description: 'Customers and small business teams get a calm, single source of truth for every day.',
    detail: 'Providers review incoming requests, manage calendars, and reduce costly no-shows.',
  },
] as const;

export const NAV_PUBLIC_LINKS = [
  { href: '/explore', label: 'Explore' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#for-businesses', label: 'For businesses' },
] as const;
