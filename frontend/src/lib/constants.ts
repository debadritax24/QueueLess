import type { ProviderCategory } from '@/types/api';

export interface CategoryTile {
  id: string;
  label: string;
  subtitle: string;
  backendCategory: ProviderCategory;
  queryHint?: string;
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
    iconKey: 'stethoscope',
  },
  {
    id: 'beauty-wellness',
    label: 'Beauty & Wellness',
    subtitle: 'Skin care, spa & massage',
    backendCategory: 'salon',
    queryHint: 'Wellness',
    iconKey: 'sparkles',
  },
  {
    id: 'hair-salon',
    label: 'Hair & Salon',
    subtitle: 'Cuts, styling & grooming',
    backendCategory: 'salon',
    iconKey: 'scissors',
  },
  {
    id: 'home-repairs',
    label: 'Home Repairs',
    subtitle: 'Electronics, plumbing & care',
    backendCategory: 'repair',
    iconKey: 'wrench',
  },
  {
    id: 'fitness',
    label: 'Fitness',
    subtitle: 'Coaching, pilates & rehab',
    backendCategory: 'fitness',
    iconKey: 'dumbbell',
  },
  {
    id: 'education-tutoring',
    label: 'Education & Tutoring',
    subtitle: '1-on-1 academic & prep',
    backendCategory: 'tutor',
    iconKey: 'graduation-cap',
  },
  {
    id: 'pet-care',
    label: 'Pet Care',
    subtitle: 'Grooming & vet checkups',
    backendCategory: 'other',
    queryHint: 'Pet',
    iconKey: 'paw-print',
  },
  {
    id: 'other-services',
    label: 'Other Services',
    subtitle: 'Consulting & local pros',
    backendCategory: 'other',
    iconKey: 'layers',
  },
];

export const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Discover',
    description:
      'Browse verified local professionals by service, neighborhood, duration, and transparent pricing.',
  },
  {
    step: '02',
    title: 'Choose a time',
    description:
      'See real-time open slots calculated directly from working hours, holidays, and active bookings.',
  },
  {
    step: '03',
    title: 'Book',
    description:
      'Lock in your appointment cleanly in seconds with zero phone tag, double bookings, or guesswork.',
  },
] as const;

export const PLATFORM_BENEFITS = [
  {
    title: 'No endless calls',
    description: 'Skip voicemail and back-and-forth chat messages just to ask what times are free.',
  },
  {
    title: 'Clear availability',
    description: 'Every slot reflects live schedule rules, service buffers, and closed dates.',
  },
  {
    title: 'Convenient booking',
    description: 'Compare durations and starting prices side-by-side before picking a time.',
  },
  {
    title: 'Appointment management',
    description: 'Track approval status, reschedule cleanly, or cancel and release slots instantly.',
  },
  {
    title: 'Less scheduling confusion',
    description: 'Atomic database locks prevent two customers from ever claiming the same window.',
  },
  {
    title: 'Better time management',
    description: 'Customers and small business teams get a calm, single source of truth for every day.',
  },
] as const;

export const NAV_PUBLIC_LINKS = [
  { href: '/explore', label: 'Explore' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#for-businesses', label: 'For businesses' },
] as const;

export const FOOTER_SECTIONS = {
  product: [
    { label: 'Explore services', href: '/explore' },
    { label: 'How QueueLess works', href: '/#how-it-works' },
    { label: 'Featured providers', href: '/#featured-providers' },
    { label: 'Categories', href: '/#categories' },
  ],
  customers: [
    { label: 'Find a provider', href: '/explore' },
    { label: 'My appointments', href: '/dashboard/appointments' },
    { label: 'Create customer account', href: '/register?role=customer' },
    { label: 'Sign in', href: '/login' },
  ],
  businesses: [
    { label: 'Join as a provider', href: '/register?role=provider' },
    { label: 'Provider studio', href: '/provider' },
    { label: 'Schedule management', href: '/provider/availability' },
    { label: 'Service catalog', href: '/provider/services' },
  ],
  company: [
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
    { label: 'Privacy policy', href: '/privacy' },
    { label: 'Terms of service', href: '/terms' },
  ],
} as const;
