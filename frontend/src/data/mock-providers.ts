import type { ProviderCategory } from '@/types/api';

export interface MockFeaturedProvider {
  id: string;
  slug: string;
  business_name: string;
  category: ProviderCategory;
  category_label: string;
  city: string;
  rating: number;
  review_count: number;
  description: string;
  starting_price_cents: number;
  currency: string;
  duration_hint: string;
  next_available_label: string;
  initials: string;
  avatar_bg: string;
  avatar_fg: string;
  is_mock: true;
  services: Array<{
    id: string;
    name: string;
    duration_minutes: number;
    price_cents: number;
    description: string;
  }>;
  sample_slots: string[];
}

/**
 * Centralized showcase data used on the landing page when the backend API is offline
 * or has no seeded records yet. Explicitly separated from live API responses.
 */
export const MOCK_FEATURED_PROVIDERS: MockFeaturedProvider[] = [
  {
    id: 'mock-harbor-dental',
    slug: 'harbor-care-dental',
    business_name: 'Harbor Care Dental',
    category: 'clinic',
    category_label: 'Healthcare',
    city: 'Seattle, WA',
    rating: 4.9,
    review_count: 142,
    description:
      'Preventive checkups, ultrasonic cleanings, and calm evening dental consultations.',
    starting_price_cents: 7500,
    currency: 'USD',
    duration_hint: '30–45 min',
    next_available_label: 'Today, 2:30 PM',
    initials: 'HC',
    avatar_bg: '#DDE8DF',
    avatar_fg: '#193B2A',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-1',
        name: 'Ultrasonic Teeth Cleaning',
        duration_minutes: 30,
        price_cents: 7500,
        description: 'Gentle plaque removal, polish, and hygiene review.',
      },
      {
        id: 'mock-svc-2',
        name: 'Comprehensive Dental Exam',
        duration_minutes: 45,
        price_cents: 9500,
        description: 'Full oral examination and personalized care plan.',
      },
    ],
    sample_slots: ['09:30', '10:30', '14:30', '15:15', '16:00'],
  },
  {
    id: 'mock-atelier-vera',
    slug: 'atelier-vera-salon',
    business_name: 'Atelier Vera Studio',
    category: 'salon',
    category_label: 'Hair & Salon',
    city: 'Austin, TX',
    rating: 4.8,
    review_count: 98,
    description:
      'Precision cuts, botanical scalp care, and quiet studio appointments with zero wait.',
    starting_price_cents: 5500,
    currency: 'USD',
    duration_hint: '45 min',
    next_available_label: 'Tomorrow, 10:00 AM',
    initials: 'AV',
    avatar_bg: '#EAE6DF',
    avatar_fg: '#3B3429',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-3',
        name: 'Precision Haircut & Finish',
        duration_minutes: 45,
        price_cents: 5500,
        description: 'Consultation, tailored cut, wash, and natural style.',
      },
      {
        id: 'mock-svc-4',
        name: 'Botanical Scalp Treatment',
        duration_minutes: 60,
        price_cents: 8500,
        description: 'Restorative steam and soothing scalp massage.',
      },
    ],
    sample_slots: ['10:00', '11:00', '13:30', '15:00'],
  },
  {
    id: 'mock-apex-tutoring',
    slug: 'beacon-math-cs-tutoring',
    business_name: 'Beacon Math & CS Studio',
    category: 'tutor',
    category_label: 'Education & Tutoring',
    city: 'Boston, MA',
    rating: 5.0,
    review_count: 64,
    description:
      'Focused 1-on-1 mentoring in calculus, algorithms, and exam preparation.',
    starting_price_cents: 6500,
    currency: 'USD',
    duration_hint: '60 min',
    next_available_label: 'Today, 4:00 PM',
    initials: 'BM',
    avatar_bg: '#E3EAE8',
    avatar_fg: '#1D3632',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-5',
        name: '1-on-1 Algorithms Coaching',
        duration_minutes: 60,
        price_cents: 6500,
        description: 'Live coding walkthrough and structured problem solving.',
      },
    ],
    sample_slots: ['11:00', '14:00', '16:00', '17:30'],
  },
  {
    id: 'mock-northside-repair',
    slug: 'northside-device-repair',
    business_name: 'Northside Tech & Appliance',
    category: 'repair',
    category_label: 'Home Repairs',
    city: 'Chicago, IL',
    rating: 4.9,
    review_count: 117,
    description:
      'Same-day diagnostics for laptops, coffee machines, and precision home electronics.',
    starting_price_cents: 4500,
    currency: 'USD',
    duration_hint: '30 min',
    next_available_label: 'Tomorrow, 11:30 AM',
    initials: 'NT',
    avatar_bg: '#E9ECE8',
    avatar_fg: '#2B352E',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-6',
        name: 'Hardware Diagnostic Bench Slot',
        duration_minutes: 30,
        price_cents: 4500,
        description: 'Dedicated bench checkup with written repair quote.',
      },
    ],
    sample_slots: ['09:00', '11:30', '14:00', '16:30'],
  },
  {
    id: 'mock-kinetix-fitness',
    slug: 'kinetix-mobility-lab',
    business_name: 'Kinetix Mobility Lab',
    category: 'fitness',
    category_label: 'Fitness',
    city: 'Denver, CO',
    rating: 4.9,
    review_count: 81,
    description:
      'Private posture assessment, reformer pilates, and injury-prevention strength sessions.',
    starting_price_cents: 7000,
    currency: 'USD',
    duration_hint: '50 min',
    next_available_label: 'Today, 5:00 PM',
    initials: 'KM',
    avatar_bg: '#DDE8DF',
    avatar_fg: '#234B38',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-7',
        name: 'Private Mobility Assessment',
        duration_minutes: 50,
        price_cents: 7000,
        description: 'Joint screen and tailored strength progression plan.',
      },
    ],
    sample_slots: ['08:00', '12:00', '17:00', '18:00'],
  },
  {
    id: 'mock-oakridge-pet',
    slug: 'oakridge-pet-wellness',
    business_name: 'Oakridge Pet Care',
    category: 'other',
    category_label: 'Pet Care',
    city: 'Portland, OR',
    rating: 4.8,
    review_count: 73,
    description:
      'Low-stress grooming appointments and one-pet-at-a-time care in a quiet studio.',
    starting_price_cents: 6000,
    currency: 'USD',
    duration_hint: '60 min',
    next_available_label: 'Tomorrow, 9:30 AM',
    initials: 'OP',
    avatar_bg: '#E8E6DF',
    avatar_fg: '#2C3327',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-8',
        name: 'Calm Full Grooming Session',
        duration_minutes: 60,
        price_cents: 6000,
        description: 'Bath, gentle brush-out, nail trim, and coat tidy.',
      },
    ],
    sample_slots: ['09:30', '11:00', '13:30', '15:30'],
  },
];
