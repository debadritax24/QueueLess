import { DateTime } from 'luxon';
import { loadEnv } from '../config/env';
import { createSupabaseClients } from '../lib/supabase';

async function runSeed() {
  const env = loadEnv();
  const { supabaseAdmin } = createSupabaseClients(env);
  if (!supabaseAdmin) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in backend/.env');
  }

  console.log('Seeding QueueLess demo users and marketplace catalog...');

  const ensureAuthUser = async (
    email: string,
    password: string,
    fullName: string,
    role: 'customer' | 'provider' | 'admin'
  ): Promise<string> => {
    const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 200 });
    const existing = listData?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (existing) {
      await supabaseAdmin.from('profiles').update({ role, full_name: fullName }).eq('id', existing.id);
      return existing.id;
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role: role === 'admin' ? 'customer' : role,
      },
    });
    if (error || !data.user) {
      throw new Error(`Failed creating user ${email}: ${error?.message}`);
    }

    if (role === 'admin') {
      await supabaseAdmin.from('profiles').update({ role: 'admin' }).eq('id', data.user.id);
    }
    return data.user.id;
  };

  const adminId = await ensureAuthUser('admin@queueless.demo', 'QueueLess123!', 'Platform Admin', 'admin');
  const customerId = await ensureAuthUser('customer@queueless.demo', 'QueueLess123!', 'Maya Lin', 'customer');
  const clinicUserId = await ensureAuthUser('clinic@queueless.demo', 'QueueLess123!', 'Dr. Elena Rostova', 'provider');
  const salonUserId = await ensureAuthUser('salon@queueless.demo', 'QueueLess123!', 'Marcus Vance', 'provider');
  const tutorUserId = await ensureAuthUser('tutor@queueless.demo', 'QueueLess123!', 'Priya Nair', 'provider');

  const providersInput = [
    {
      user_id: clinicUserId,
      business_name: 'Harbor Care Dental Clinic',
      slug: 'harbor-care-dental',
      category: 'clinic',
      description: 'Comprehensive family dentistry, cleanings, and emergency dental consultations with transparent scheduling.',
      address: '410 Harbor Boulevard, Suite 200',
      city: 'Seattle',
      phone: '+1-206-555-0140',
      timezone: 'America/Los_Angeles',
      approval_status: 'approved',
      auto_confirm_bookings: false,
      services: [
        { name: 'Comprehensive Dental Checkup', category: 'General Dentistry', duration_minutes: 45, buffer_minutes: 15, price_cents: 9500 },
        { name: 'Ultrasonic Teeth Cleaning', category: 'Preventive Care', duration_minutes: 30, buffer_minutes: 10, price_cents: 7500 },
      ],
    },
    {
      user_id: salonUserId,
      business_name: 'Velvet & Shears Studio',
      slug: 'velvet-shears-studio',
      category: 'salon',
      description: 'Precision haircuts, botanical scalp treatments, and modern styling tailored to every hair texture.',
      address: '88 Mercer Street',
      city: 'Austin',
      phone: '+1-512-555-0192',
      timezone: 'America/Chicago',
      approval_status: 'approved',
      auto_confirm_bookings: true,
      services: [
        { name: 'Signature Haircut & Blowout', category: 'Haircut', duration_minutes: 45, buffer_minutes: 15, price_cents: 6500 },
        { name: 'Beard Trim & Hot Towel', category: 'Grooming', duration_minutes: 30, buffer_minutes: 5, price_cents: 3500 },
      ],
    },
    {
      user_id: tutorUserId,
      business_name: 'Apex Math & CS Tutoring',
      slug: 'apex-math-cs',
      category: 'tutor',
      description: '1-on-1 university & high school mentoring in calculus, linear algebra, data structures, and interview prep.',
      address: 'Remote / Online Session',
      city: 'Boston',
      phone: '+1-617-555-0188',
      timezone: 'America/New_York',
      approval_status: 'pending',
      auto_confirm_bookings: false,
      services: [
        { name: 'Algorithms & Coding Prep (60m)', category: 'Computer Science', duration_minutes: 60, buffer_minutes: 10, price_cents: 8000 },
      ],
    },
  ];

  const createdProviders: Array<{ id: string; timezone: string; serviceId: string }> = [];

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

    let firstServiceId = '';
    for (const s of services) {
      const { data: svc, error: sErr } = await supabaseAdmin
        .from('services')
        .upsert({ provider_id: prov.id, ...s, currency: 'USD', is_active: true }, { onConflict: 'provider_id,name' })
        .select('*')
        .single();
      if (sErr || !svc) throw new Error(`Service upsert failed: ${sErr?.message}`);
      if (!firstServiceId) firstServiceId = svc.id;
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

    if (p.approval_status === 'approved') {
      createdProviders.push({ id: prov.id, timezone: prov.timezone, serviceId: firstServiceId });
    }
  }

  // Create one upcoming sample appointment for tomorrow weekday if none exist
  const target = createdProviders[0];
  if (target) {
    let nextDay = DateTime.now().setZone(target.timezone).plus({ days: 1 }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 });
    while (nextDay.weekday > 5) nextDay = nextDay.plus({ days: 1 });

    await supabaseAdmin.rpc('create_appointment_atomic', {
      p_customer_id: customerId,
      p_provider_id: target.id,
      p_service_id: target.serviceId,
      p_start_at: nextDay.toUTC().toISO(),
      p_customer_notes: 'Demo seeded appointment',
    });
  }

  console.log('Seed complete! Demo accounts (password: QueueLess123!):');
  console.log(' - Admin:    admin@queueless.demo');
  console.log(' - Customer: customer@queueless.demo');
  console.log(' - Provider: clinic@queueless.demo (approved)');
  console.log(' - Provider: salon@queueless.demo (approved, auto-confirm)');
  console.log(' - Provider: tutor@queueless.demo (pending admin approval)');
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
