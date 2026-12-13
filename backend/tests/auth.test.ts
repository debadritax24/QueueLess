import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { InMemoryDataStore } from '../src/repositories/inMemoryDataStore';
import { Profile } from '../src/types/domain';

describe('Auth Identifier Resolution, Registration Availability & Username Profile Flows', () => {
  let store: InMemoryDataStore;
  let app: ReturnType<typeof createApp>;

  const user1Id = '11111111-1111-1111-1111-111111111111';
  const user2Id = '22222222-2222-2222-2222-222222222222';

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
      username: string,
      full_name: string
    ): Profile => ({
      id,
      email,
      username,
      full_name,
      phone: null,
      avatar_url: null,
      role: 'customer',
      is_active: true,
      timezone: 'Asia/Kolkata',
      created_at: now,
      updated_at: now,
    });

    store.profiles.set(
      user1Id,
      makeProfile(user1Id, 'ananya@example.in', 'ananya_sharma', 'Ananya Sharma')
    );
    store.profiles.set(
      user2Id,
      makeProfile(user2Id, 'rohan@example.in', 'rohan_d', 'Rohan Deshmukh')
    );
    store.tokens.set('tok-u1', { id: user1Id, email: 'ananya@example.in' });
  });

  it('resolves username case-insensitively and blocks email enumeration via POST /auth/resolve-identifier', async () => {
    const byUsername = await request(app)
      .post('/api/v1/auth/resolve-identifier')
      .send({ identifier: 'Ananya_Sharma' });
    expect(byUsername.status).toBe(200);
    expect(byUsername.body.data.email).toBe('ananya@example.in');

    const byEmail = await request(app)
      .post('/api/v1/auth/resolve-identifier')
      .send({ identifier: 'ROHAN@EXAMPLE.IN' });
    expect(byEmail.status).toBe(400);
    expect(byEmail.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(app)
      .post('/api/v1/auth/resolve-identifier')
      .send({ identifier: 'nonexistent_user' });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');

    const invalid = await request(app)
      .post('/api/v1/auth/resolve-identifier')
      .send({ identifier: 'a' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('checks unregistered email and username availability via GET /auth/check-availability', async () => {
    const takenBoth = await request(app)
      .get('/api/v1/auth/check-availability')
      .query({ email: 'Ananya@Example.in', username: 'Rohan_D' });
    expect(takenBoth.status).toBe(200);
    expect(takenBoth.body.data).toEqual({
      emailAvailable: false,
      usernameAvailable: false,
    });

    const freshBoth = await request(app)
      .get('/api/v1/auth/check-availability')
      .query({ email: 'fresh.user@example.in', username: 'fresh_user_01' });
    expect(freshBoth.status).toBe(200);
    expect(freshBoth.body.data).toEqual({
      emailAvailable: true,
      usernameAvailable: true,
    });

    const badFormat = await request(app)
      .get('/api/v1/auth/check-availability')
      .query({ username: 'bad user!' });
    expect(badFormat.status).toBe(400);
  });

  it('updates unique username via PATCH /auth/me and rejects taken usernames', async () => {
    const conflict = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', 'Bearer tok-u1')
      .send({ username: 'rohan_d' });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('DUPLICATE_RESOURCE');

    const updated = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', 'Bearer tok-u1')
      .send({ username: 'ananya.ist' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.profile.username).toBe('ananya.ist');
  });
});
