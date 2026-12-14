import crypto from 'crypto';
import { DateTime } from 'luxon';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { InMemoryDataStore } from '../src/repositories/inMemoryDataStore';
import { Profile, ServiceItem, ServiceProvider } from '../src/types/domain';

describe('QueueLess REST API Integration & Business Rule Verification', () => {
  let store: InMemoryDataStore;
  let app: ReturnType<typeof createApp>;

  const customer1Id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  const customer2Id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';
  const providerUserId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  const pendingProviderUserId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb2';
  const adminId = 'cccccccc-cccc-cccc-cccc-ccccccccccc1';

  const providerId = 'dddddddd-dddd-dddd-dddd-ddddddddddd1';
  const pendingProviderId = 'dddddddd-dddd-dddd-dddd-ddddddddddd2';
  const serviceId = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1';

  const futureDate = DateTime.utc().plus({ days: 7 }).toFormat('yyyy-MM-dd');
  const futureDow = DateTime.fromISO(futureDate, { zone: 'utc' }).weekday % 7;
  const slot1000 = DateTime.fromISO(`${futureDate}T10:00:00`, { zone: 'utc' }).toISO()!;
  const slot1100 = DateTime.fromISO(`${futureDate}T11:00:00`, { zone: 'utc' }).toISO()!;

  beforeEach(() => {
    store = new InMemoryDataStore();
    app = createApp({
      env: {
        PORT: 4000,
        NODE_ENV: 'test',
        FRONTEND_ORIGIN: 'http://localhost:3000',
      },
      store,
      disableRateLimit: true,
    });

    const now = new Date().toISOString();
    const makeProfile = (
      id: string,
      email: string,
      full_name: string,
      role: Profile['role']
    ): Profile => ({
      id,
      email,
      full_name,
      phone: null,
      avatar_url: null,
      role,
      is_active: true,
      timezone: 'UTC',
      created_at: now,
      updated_at: now,
    });

    store.profiles.set(customer1Id, makeProfile(customer1Id, 'c1@test.dev', 'Customer One', 'customer'));
    store.profiles.set(customer2Id, makeProfile(customer2Id, 'c2@test.dev', 'Customer Two', 'customer'));
    store.profiles.set(providerUserId, makeProfile(providerUserId, 'p1@test.dev', 'Provider One', 'provider'));
    store.profiles.set(pendingProviderUserId, makeProfile(pendingProviderUserId, 'p2@test.dev', 'Provider Two', 'provider'));
    store.profiles.set(adminId, makeProfile(adminId, 'admin@test.dev', 'Admin User', 'admin'));

    store.tokens.set('tok-c1', { id: customer1Id, email: 'c1@test.dev' });
    store.tokens.set('tok-c2', { id: customer2Id, email: 'c2@test.dev' });
    store.tokens.set('tok-p1', { id: providerUserId, email: 'p1@test.dev' });
    store.tokens.set('tok-p2', { id: pendingProviderUserId, email: 'p2@test.dev' });
    store.tokens.set('tok-admin', { id: adminId, email: 'admin@test.dev' });

    const approvedProvider: ServiceProvider = {
      id: providerId,
      user_id: providerUserId,
      business_name: 'Bright Clinic',
      slug: 'bright-clinic',
      category: 'clinic',
      description: 'Medical clinic',
      address: '100 Main St',
      city: 'Austin',
      phone: '555-0100',
      timezone: 'UTC',
      approval_status: 'approved',
      auto_confirm_bookings: false,
      status_reason: null,
      reviewed_by: adminId,
      reviewed_at: now,
      created_at: now,
      updated_at: now,
    };

    const pendingProvider: ServiceProvider = {
      ...approvedProvider,
      id: pendingProviderId,
      user_id: pendingProviderUserId,
      business_name: 'Pending Salon',
      slug: 'pending-salon',
      category: 'salon',
      approval_status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
    };

    store.providers.set(providerId, approvedProvider);
    store.providers.set(pendingProviderId, pendingProvider);

    const svc: ServiceItem = {
      id: serviceId,
      provider_id: providerId,
      name: 'General Consultation',
      description: '30 min checkup',
      category: 'Consultation',
      duration_minutes: 30,
      buffer_minutes: 0,
      price_cents: 5000,
      currency: 'USD',
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    store.services.set(serviceId, svc);

    store.availability.set(providerId, [
      {
        id: crypto.randomUUID(),
        provider_id: providerId,
        day_of_week: futureDow,
        start_time: '09:00',
        end_time: '13:00',
        is_available: true,
      },
    ]);
  });

  it('rejects unauthenticated requests and enforces role boundaries', async () => {
    const unauth = await request(app).get('/api/v1/appointments');
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe('UNAUTHORIZED');

    const forbiddenAdmin = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', 'Bearer tok-c1');
    expect(forbiddenAdmin.status).toBe(403);
    expect(forbiddenAdmin.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('exposes only approved providers publicly and computes live slots', async () => {
    const listRes = await request(app).get('/api/v1/providers');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].id).toBe(providerId);

    const slotsRes = await request(app).get(
      `/api/v1/providers/${providerId}/slots?serviceId=${serviceId}&date=${futureDate}`
    );
    expect(slotsRes.status).toBe(200);
    expect(slotsRes.body.data.slots.length).toBe(8); // 09:00..13:00 in 30m increments
  });

  it('prevents double bookings under 10 concurrent booking requests', async () => {
    const tokens = ['tok-c1', 'tok-c2', 'tok-c1', 'tok-c2', 'tok-c1', 'tok-c2', 'tok-c1', 'tok-c2', 'tok-c1', 'tok-c2'];
    const responses = await Promise.all(
      tokens.map((tok) =>
        request(app)
          .post('/api/v1/appointments')
          .set('Authorization', `Bearer ${tok}`)
          .send({
            provider_id: providerId,
            service_id: serviceId,
            start_at: slot1000,
          })
      )
    );

    const created = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(9);
    expect(conflicts.every((r) => r.body.error.code === 'SLOT_CONFLICT')).toBe(true);
  });

  it('blocks past bookings, cross-customer access, and releases slot on cancellation', async () => {
    const pastIso = DateTime.utc().minus({ hours: 2 }).toISO()!;
    const pastRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer tok-c1')
      .send({ provider_id: providerId, service_id: serviceId, start_at: pastIso });
    expect(pastRes.status).toBe(422);

    const bookRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer tok-c1')
      .send({ provider_id: providerId, service_id: serviceId, start_at: slot1000 });
    expect(bookRes.status).toBe(201);
    const apptId = bookRes.body.data.id;

    // Customer 2 cannot view or cancel Customer 1's appointment
    const viewForbidden = await request(app)
      .get(`/api/v1/appointments/${apptId}`)
      .set('Authorization', 'Bearer tok-c2');
    expect(viewForbidden.status).toBe(403);

    const cancelForbidden = await request(app)
      .patch(`/api/v1/appointments/${apptId}/cancel`)
      .set('Authorization', 'Bearer tok-c2')
      .send({ reason: 'Malicious' });
    expect(cancelForbidden.status).toBe(403);

    // Customer 1 cancels -> slot is released -> Customer 2 can now book 10:00
    const cancelOk = await request(app)
      .patch(`/api/v1/appointments/${apptId}/cancel`)
      .set('Authorization', 'Bearer tok-c1')
      .send({ reason: 'Cannot attend' });
    expect(cancelOk.status).toBe(200);
    expect(cancelOk.body.data.status).toBe('cancelled');

    const rebookRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer tok-c2')
      .send({ provider_id: providerId, service_id: serviceId, start_at: slot1000 });
    expect(rebookRes.status).toBe(201);
  });

  it('handles atomic rescheduling and conflict preservation', async () => {
    const b1 = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer tok-c1')
      .send({ provider_id: providerId, service_id: serviceId, start_at: slot1000 });
    const b2 = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer tok-c2')
      .send({ provider_id: providerId, service_id: serviceId, start_at: slot1100 });
    expect(b1.status).toBe(201);
    expect(b2.status).toBe(201);

    // Reschedule b1 into occupied slot1100 -> 409 and b1 stays at slot1000
    const badResched = await request(app)
      .patch(`/api/v1/appointments/${b1.body.data.id}/reschedule`)
      .set('Authorization', 'Bearer tok-c1')
      .send({ new_start_at: slot1100 });
    expect(badResched.status).toBe(409);

    const detail = await request(app)
      .get(`/api/v1/appointments/${b1.body.data.id}`)
      .set('Authorization', 'Bearer tok-c1');
    expect(new Date(detail.body.data.appointment.start_at).getTime()).toBe(new Date(slot1000).getTime());

    // Reschedule b1 to free 12:00 -> succeeds and frees 10:00
    const slot1200 = DateTime.fromISO(`${futureDate}T12:00:00`, { zone: 'utc' }).toISO()!;
    const okResched = await request(app)
      .patch(`/api/v1/appointments/${b1.body.data.id}/reschedule`)
      .set('Authorization', 'Bearer tok-c1')
      .send({ new_start_at: slot1200, reason: 'Moved later' });
    expect(okResched.status).toBe(200);
    expect(okResched.body.data.reschedule_count).toBe(1);
  });

  it('enforces provider appointment lifecycle, price snapshots, and admin moderation', async () => {
    const bookRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer tok-c1')
      .send({ provider_id: providerId, service_id: serviceId, start_at: slot1000 });
    const apptId = bookRes.body.data.id;

    // Provider updates service price after booking -> existing booking keeps 5000 snapshot
    await request(app)
      .patch(`/api/v1/provider/services/${serviceId}`)
      .set('Authorization', 'Bearer tok-p1')
      .send({ price_cents: 9000 });

    const detail = await request(app)
      .get(`/api/v1/appointments/${apptId}`)
      .set('Authorization', 'Bearer tok-p1');
    expect(detail.body.data.appointment.price_cents_snapshot).toBe(5000);

    // Provider accepts -> starts -> completes
    const confirm = await request(app)
      .patch(`/api/v1/provider/appointments/${apptId}/status`)
      .set('Authorization', 'Bearer tok-p1')
      .send({ status: 'confirmed' });
    expect(confirm.status).toBe(200);

    const complete = await request(app)
      .patch(`/api/v1/provider/appointments/${apptId}/status`)
      .set('Authorization', 'Bearer tok-p1')
      .send({ status: 'completed' });
    expect(complete.status).toBe(200);

    // Cannot revert completed -> confirmed
    const invalidRevert = await request(app)
      .patch(`/api/v1/provider/appointments/${apptId}/status`)
      .set('Authorization', 'Bearer tok-p1')
      .send({ status: 'confirmed' });
    expect(invalidRevert.status).toBe(422);

    // Admin approves pending provider -> appears in public list
    const approveRes = await request(app)
      .patch(`/api/v1/admin/providers/${pendingProviderId}/approval`)
      .set('Authorization', 'Bearer tok-admin')
      .send({ approval_status: 'approved', status_reason: 'Verified' });
    expect(approveRes.status).toBe(200);

    const publicAfter = await request(app).get('/api/v1/providers');
    expect(publicAfter.body.data).toHaveLength(2);

    // Customer submits report -> Admin resolves it -> Admin suspends customer -> blocked on API
    const reportRes = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', 'Bearer tok-c1')
      .send({
        target_type: 'provider',
        target_provider_id: providerId,
        reason_category: 'other',
        description: 'Testing moderation report creation workflow.',
      });
    expect(reportRes.status).toBe(201);

    const resolveRes = await request(app)
      .patch(`/api/v1/admin/reports/${reportRes.body.data.id}`)
      .set('Authorization', 'Bearer tok-admin')
      .send({ status: 'resolved', admin_notes: 'Reviewed and closed.' });
    expect(resolveRes.status).toBe(200);

    const suspendCustomer = await request(app)
      .patch(`/api/v1/admin/users/${customer1Id}/status`)
      .set('Authorization', 'Bearer tok-admin')
      .send({ is_active: false });
    expect(suspendCustomer.status).toBe(200);

    const blockedRes = await request(app)
      .get('/api/v1/appointments')
      .set('Authorization', 'Bearer tok-c1');
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('hides providers with suspended owner profiles from public catalog and slots, and validates report targets', async () => {
    const badReport = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', 'Bearer tok-c1')
      .send({
        target_type: 'provider',
        target_user_id: providerUserId,
        reason_category: 'other',
        description: 'Mismatched target type and target id check.',
      });
    expect(badReport.status).toBe(400);
    expect(badReport.body.error.code).toBe('VALIDATION_ERROR');

    const suspendOwner = await request(app)
      .patch(`/api/v1/admin/users/${providerUserId}/status`)
      .set('Authorization', 'Bearer tok-admin')
      .send({ is_active: false });
    expect(suspendOwner.status).toBe(200);

    const publicProviders = await request(app).get('/api/v1/providers');
    expect(publicProviders.status).toBe(200);
    expect(publicProviders.body.data).toHaveLength(0);

    const publicServices = await request(app).get('/api/v1/services');
    expect(publicServices.status).toBe(200);
    expect(publicServices.body.data).toHaveLength(0);

    const providerDetail = await request(app).get('/api/v1/providers/bright-clinic');
    expect(providerDetail.status).toBe(404);

    const slotsRes = await request(app)
      .get(`/api/v1/providers/${providerId}/slots`)
      .query({ serviceId, date: futureDate });
    expect(slotsRes.status).toBe(404);
  });

  it('allows configured or same-host origins for CORS and blocks untrusted origins', async () => {
    const allowedConfigured = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000');
    expect(allowedConfigured.status).toBe(200);
    expect(allowedConfigured.headers['access-control-allow-origin']).toBe('http://localhost:3000');

    const sameHostVercel = await request(app)
      .get('/api/v1/health')
      .set('X-Forwarded-Host', 'queueless.vercel.app')
      .set('Origin', 'https://queueless.vercel.app');
    expect(sameHostVercel.status).toBe(200);
    expect(sameHostVercel.headers['access-control-allow-origin']).toBe('https://queueless.vercel.app');

    const blockedOrigin = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.com');
    expect(blockedOrigin.status).toBe(403);
    expect(blockedOrigin.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('validates contact submissions, provider-category service filters, IANA timezones, and duplicate shifts', async () => {
    const svcByCat = await request(app).get('/api/v1/services?category=clinic');
    expect(svcByCat.status).toBe(200);
    expect(svcByCat.body.data).toHaveLength(1);

    const badTz = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', 'Bearer tok-c1')
      .send({ timezone: 'UTC+05:30' });
    expect(badTz.status).toBe(400);

    const dupShift = await request(app)
      .put('/api/v1/provider/availability')
      .set('Authorization', 'Bearer tok-p1')
      .send({
        windows: [
          { day_of_week: 1, start_time: '09:00', end_time: '12:00', is_available: false },
          { day_of_week: 1, start_time: '09:00', end_time: '12:00', is_available: false },
        ],
      });
    expect(dupShift.status).toBe(400);

    const contactBad = await request(app).post('/api/v1/contact').send({
      name: 'A',
      email: 'bad',
      subject: 'Hi',
      message: 'short',
    });
    expect(contactBad.status).toBe(400);

    const contactOk = await request(app).post('/api/v1/contact').send({
      name: 'Debadrita',
      email: 'deba@example.com',
      subject: 'Clinic onboarding question',
      message: 'Looking to onboard our dental clinic on QueueLess.',
    });
    expect(contactOk.status).toBe(201);
    expect(contactOk.body.data.received).toBe(true);
  });
});
