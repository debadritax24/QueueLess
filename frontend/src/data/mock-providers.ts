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
    id: 'mock-indiranagar-dental',
    slug: 'indiranagar-dental-studio',
    business_name: 'Indiranagar Dental Studio',
    category: 'clinic',
    category_label: 'Healthcare',
    city: 'Bengaluru, KA',
    rating: 4.9,
    review_count: 142,
    description:
      'Preventive checkups, ultrasonic scaling, and calm evening dental consultations in Indiranagar.',
    starting_price_cents: 69900,
    currency: 'INR',
    duration_hint: '30–45 min',
    next_available_label: 'Today, 2:30 PM',
    initials: 'ID',
    avatar_bg: '#DDE8DF',
    avatar_fg: '#193B2A',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-1',
        name: 'Ultrasonic Teeth Cleaning',
        duration_minutes: 30,
        price_cents: 69900,
        description: 'Gentle plaque removal, polish, and hygiene review.',
      },
      {
        id: 'mock-svc-2',
        name: 'Comprehensive Dental Exam',
        duration_minutes: 45,
        price_cents: 99900,
        description: 'Full oral examination and personalized care plan.',
      },
    ],
    sample_slots: ['09:30', '10:30', '14:30', '15:15', '16:00'],
  },
  {
    id: 'mock-bandra-botanics',
    slug: 'bandra-botanics-salon',
    business_name: 'Bandra Botanics Salon',
    category: 'salon',
    category_label: 'Hair & Salon',
    city: 'Mumbai, MH',
    rating: 4.8,
    review_count: 98,
    description:
      'Precision cuts, Ayurvedic scalp spa, and quiet studio appointments in Bandra West with zero wait.',
    starting_price_cents: 79900,
    currency: 'INR',
    duration_hint: '45 min',
    next_available_label: 'Tomorrow, 10:00 AM',
    initials: 'BB',
    avatar_bg: '#EAE6DF',
    avatar_fg: '#3B3429',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-3',
        name: 'Precision Haircut & Finish',
        duration_minutes: 45,
        price_cents: 79900,
        description: 'Consultation, tailored cut, wash, and natural style.',
      },
      {
        id: 'mock-svc-4',
        name: 'Ayurvedic Scalp Treatment',
        duration_minutes: 60,
        price_cents: 129900,
        description: 'Restorative steam and soothing herbal scalp massage.',
      },
    ],
    sample_slots: ['10:00', '11:00', '13:30', '15:00'],
  },
  {
    id: 'mock-sankalp-tutoring',
    slug: 'sankalp-math-cs-studio',
    business_name: 'Sankalp Math & CS Studio',
    category: 'tutor',
    category_label: 'Education & Tutoring',
    city: 'New Delhi, DL',
    rating: 5.0,
    review_count: 64,
    description:
      'Focused 1-on-1 mentoring in JEE math, algorithms, and board exam preparation.',
    starting_price_cents: 99900,
    currency: 'INR',
    duration_hint: '60 min',
    next_available_label: 'Today, 4:00 PM',
    initials: 'SM',
    avatar_bg: '#E3EAE8',
    avatar_fg: '#1D3632',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-5',
        name: '1-on-1 Algorithms Coaching',
        duration_minutes: 60,
        price_cents: 99900,
        description: 'Live coding walkthrough and structured problem solving.',
      },
    ],
    sample_slots: ['11:00', '14:00', '16:00', '17:30'],
  },
  {
    id: 'mock-deccan-repair',
    slug: 'deccan-tech-appliance',
    business_name: 'Deccan Tech & Appliance Care',
    category: 'repair',
    category_label: 'Home Repairs',
    city: 'Hyderabad, TS',
    rating: 4.9,
    review_count: 117,
    description:
      'Same-day diagnostics for laptops, inverter ACs, and precision home electronics across Jubilee Hills.',
    starting_price_cents: 39900,
    currency: 'INR',
    duration_hint: '30 min',
    next_available_label: 'Tomorrow, 11:30 AM',
    initials: 'DT',
    avatar_bg: '#E9ECE8',
    avatar_fg: '#2B352E',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-6',
        name: 'Hardware Diagnostic Bench Slot',
        duration_minutes: 30,
        price_cents: 39900,
        description: 'Dedicated bench checkup with written GST repair estimate.',
      },
    ],
    sample_slots: ['09:00', '11:30', '14:00', '16:30'],
  },
  {
    id: 'mock-koregaon-fitness',
    slug: 'koregaon-mobility-pilates',
    business_name: 'Koregaon Mobility & Pilates',
    category: 'fitness',
    category_label: 'Fitness',
    city: 'Pune, MH',
    rating: 4.9,
    review_count: 81,
    description:
      'Private posture assessment, reformer pilates, and injury-prevention strength sessions in Koregaon Park.',
    starting_price_cents: 85000,
    currency: 'INR',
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
        price_cents: 85000,
        description: 'Joint screen and tailored strength progression plan.',
      },
    ],
    sample_slots: ['08:00', '12:00', '17:00', '18:00'],
  },
  {
    id: 'mock-adyar-pet',
    slug: 'adyar-paws-grooming',
    business_name: 'Adyar Paws & Grooming',
    category: 'other',
    category_label: 'Pet Care',
    city: 'Chennai, TN',
    rating: 4.8,
    review_count: 73,
    description:
      'Low-stress grooming appointments and one-pet-at-a-time care in a quiet Adyar studio.',
    starting_price_cents: 75000,
    currency: 'INR',
    duration_hint: '60 min',
    next_available_label: 'Tomorrow, 9:30 AM',
    initials: 'AP',
    avatar_bg: '#E8E6DF',
    avatar_fg: '#2C3327',
    is_mock: true,
    services: [
      {
        id: 'mock-svc-8',
        name: 'Calm Full Grooming Session',
        duration_minutes: 60,
        price_cents: 75000,
        description: 'Bath, gentle brush-out, nail trim, and coat tidy.',
      },
    ],
    sample_slots: ['09:30', '11:00', '13:30', '15:30'],
  },
];
