import { DateTime } from 'luxon';
import { loadEnv } from '../config/env';
import { createSupabaseClients } from '../lib/supabase';

/**
 * Seeds provider catalog data for existing or env-specified provider accounts.
 * Requires explicit environment variables (no hardcoded credentials in source).
 */
async function runSeed() {
  const env = loadEnv();
  const { supabaseAdmin } = createSupabaseClients(env);
  if (!supabaseAdmin) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in root .env');
  }

  const seedPassword = process.env.SEED_USER_PASSWORD;
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const clinicEmail = process.env.SEED_CLINIC_EMAIL;
  const salonEmail = process.env.SEED_SALON_EMAIL;
  const tutorEmail = process.env.SEED_TUTOR_EMAIL;

  if (!clinicEmail || !salonEmail || !tutorEmail) {
    throw new Error(
      'Set SEED_CLINIC_EMAIL, SEED_SALON_EMAIL, and SEED_TUTOR_EMAIL (and SEED_USER_PASSWORD if creating new users) in your environment before running seed.'
    );
  }

  const resolveOrCreateUser = async (
    email: string,
    fullName: string,
    username: string,
    role: 'customer' | 'provider' | 'admin'
  ): Promise<string> => {
    const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
      perPage: 200,
    });
    if (listErr) throw listErr;
    const existing = listData?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (existing) {
      await supabaseAdmin
        .from('profiles')
        .update({ role, full_name: fullName, username })
        .eq('id', existing.id);
      return existing.id;
    }

    if (!seedPassword || seedPassword.length < 8) {
      throw new Error(
        `User ${email} does not exist yet. Provide SEED_USER_PASSWORD (min 8 chars) to create seed accounts.`
      );
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: seedPassword,
      email_confirm: true,
      user_metadata: {
        username,
        full_name: fullName,
        role: role === 'admin' ? 'customer' : role,
      },
    });
    if (error || !data.user) {
      throw new Error(`Failed creating user ${email}: ${error?.message}`);
    }

    if (role === 'admin') {
      await supabaseAdmin.from('profiles').update({ role: 'admin', username }).eq('id', data.user.id);
    }
    return data.user.id;
  };

  console.log('Seeding QueueLess marketplace catalog...');

  const adminId = adminEmail
    ? await resolveOrCreateUser(adminEmail, 'Platform Admin', 'platform_admin', 'admin')
    : null;
  const clinicUserId = await resolveOrCreateUser(
    clinicEmail,
    'Dr. Kavya Nair',
    'indiranagar_dental',
    'provider'
  );
  const salonUserId = await resolveOrCreateUser(
    salonEmail,
    'Rohan Deshmukh',
    'bandra_botanics',
    'provider'
  );
  const tutorUserId = await resolveOrCreateUser(
    tutorEmail,
    'Siddharth Iyer',
    'sankalp_studio',
    'provider'
  );

  const providersInput = [
    {
      user_id: clinicUserId,
      business_name: 'Indiranagar Dental Studio',
      slug: 'indiranagar-dental-studio',
      category: 'clinic',
      description:
        'Comprehensive family dentistry, ultrasonic scaling, and evening dental consultations in Bengaluru.',
      address: '100 Feet Road, Indiranagar',
      city: 'Bengaluru',
      phone: '+91-80-4112-8900',
      timezone: 'Asia/Kolkata',
      approval_status: 'approved',
      auto_confirm_bookings: false,
      services: [
        {
          name: 'Comprehensive Dental Checkup',
          category: 'General Dentistry',
          duration_minutes: 45,
          buffer_minutes: 15,
          price_cents: 99900,
        },
        {
          name: 'Ultrasonic Teeth Cleaning',
          category: 'Preventive Care',
          duration_minutes: 30,
          buffer_minutes: 10,
          price_cents: 69900,
        },
      ],
    },
    {
      user_id: salonUserId,
      business_name: 'Bandra Botanics Salon',
      slug: 'bandra-botanics-salon',
      category: 'salon',
      description:
        'Precision haircuts, Ayurvedic scalp rituals, and modern styling in Bandra West.',
      address: 'Pali Hill, Bandra West',
      city: 'Mumbai',
      phone: '+91-22-2640-7710',
      timezone: 'Asia/Kolkata',
      approval_status: 'approved',
      auto_confirm_bookings: true,
      services: [
        {
          name: 'Signature Haircut & Blowout',
          category: 'Haircut',
          duration_minutes: 45,
          buffer_minutes: 15,
          price_cents: 79900,
        },
        {
          name: 'Beard Trim & Hot Towel',
          category: 'Grooming',
          duration_minutes: 30,
          buffer_minutes: 5,
          price_cents: 44900,
        },
      ],
    },
    {
      user_id: tutorUserId,
      business_name: 'Sankalp Math & Coding Studio',
      slug: 'sankalp-math-cs-studio',
      category: 'tutor',
      description:
        '1-on-1 CBSE, JEE, and placement preparation in calculus, linear algebra, and DSA.',
      address: 'Hauz Khas Enclave / Online',
      city: 'New Delhi',
      phone: '+91-11-4056-2290',
      timezone: 'Asia/Kolkata',
      approval_status: 'pending',
      auto_confirm_bookings: false,
      services: [
        {
          name: 'Algorithms & Coding Prep (60m)',
          category: 'Computer Science',
          duration_minutes: 60,
          buffer_minutes: 10,
          price_cents: 99900,
        },
      ],
    },
  ];

  for (const p of providersInput) {
    const { services, ...providerRow } = p;
    const { data: prov, error } = await supabaseAdmin
      .from('service_providers')
      .upsert(
        {
          ...providerRow,
          reviewed_by: p.approval_status === 'approved' ? adminId : null,
          reviewed_at: p.approval_status === 'approved' ? new Date().toISOString() : null,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();

    if (error || !prov) throw new Error(`Provider upsert failed: ${error?.message}`);

    for (const s of services) {
      const { error: sErr } = await supabaseAdmin
        .from('services')
        .upsert(
          { provider_id: prov.id, ...s, currency: 'INR', is_active: true },
          { onConflict: 'provider_id,name' }
        );
      if (sErr) throw new Error(`Service upsert failed: ${sErr.message}`);
    }

    await supabaseAdmin.from('provider_availability').delete().eq('provider_id', prov.id);
    const weekdayWindows = [1, 2, 3, 4, 5].map((dow) => ({
      provider_id: prov.id,
      day_of_week: dow,
      start_time: '09:00',
      end_time: '17:00',
      is_available: true,
    }));
    await supabaseAdmin.from('provider_availability').insert(weekdayWindows);
  }

  console.log(
    `Catalog seed complete (${DateTime.now().setZone('Asia/Kolkata').toISO()}).`
  );
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
