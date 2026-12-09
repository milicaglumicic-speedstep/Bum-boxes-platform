import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAuthApp, type AuthAppInstance } from '../../services/auth-service/src/app.js';

describe('auth-service API contract', () => {
  let instance: AuthAppInstance;
  const email = 'radionica@bumkutije.rs';
  const password = 'ChangeMe123!';
  const internalKey = 'auth-contract-key';

  beforeAll(() => {
    instance = createAuthApp({
      dbPath: ':memory:',
      internalServiceKey: internalKey,
      staffSeedEmail: email,
      staffSeedPassword: password,
      staffSeedName: 'BUM Radionica'
    });
  });

  afterAll(() => {
    instance.db.close();
  });

  it('rejects invalid login (401) and malformed login payload (400)', async () => {
    const badPayload = await request(instance.app)
      .post('/api/staff/auth/login')
      .send({ email: 'not-an-email', password: '' });
    expect(badPayload.status).toBe(400);
    expect(badPayload.body.error.code).toBe('VALIDATION_ERROR');

    const wrongPass = await request(instance.app)
      .post('/api/staff/auth/login')
      .send({ email, password: 'WrongPassword' });
    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('logs in, reads /me, verifies token internally, and revokes session on logout', async () => {
    const agent = request.agent(instance.app);

    const loginRes = await agent.post('/api/staff/auth/login').send({ email, password });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe(email);

    const setCookieHeader = loginRes.headers['set-cookie']?.[0] ?? '';
    const match = /bum_staff_session=([^;]+)/.exec(setCookieHeader);
    expect(match?.[1]).toBeTruthy();
    const rawToken = match![1];

    const meRes = await agent.get('/api/staff/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(email);

    const verifyRes = await request(instance.app)
      .post('/api/staff/auth/verify')
      .set('x-internal-service-key', internalKey)
      .send({ token: rawToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.user.email).toBe(email);

    const logoutRes = await agent.post('/api/staff/auth/logout');
    expect(logoutRes.status).toBe(200);

    const meAfter = await agent.get('/api/staff/auth/me');
    expect(meAfter.status).toBe(401);

    const verifyAfter = await request(instance.app)
      .post('/api/staff/auth/verify')
      .set('x-internal-service-key', internalKey)
      .send({ token: rawToken });
    expect(verifyAfter.status).toBe(401);
  });

  it('supports case-insensitive email login, rejects unknown email (401), and requires internal key on /verify (401)', async () => {
    const upperLogin = await request(instance.app)
      .post('/api/staff/auth/login')
      .send({ email: email.toUpperCase(), password });
    expect(upperLogin.status).toBe(200);
    expect(upperLogin.body.user.email).toBe(email);

    const unknownUser = await request(instance.app)
      .post('/api/staff/auth/login')
      .send({ email: 'nobody@bumkutije.rs', password });
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body.error.code).toBe('INVALID_CREDENTIALS');

    const unauthVerify = await request(instance.app)
      .post('/api/staff/auth/verify')
      .send({ token: 'any-token' });
    expect(unauthVerify.status).toBe(401);
    expect(unauthVerify.body.error.code).toBe('UNAUTHORIZED_SERVICE');
  });
});
