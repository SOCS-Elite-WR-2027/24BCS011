import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.ENABLE_SCHEDULER = 'false';

const { createApp } = await import('../src/app.js');
const { authorize } = await import('../src/middleware/auth.middleware.js');
const { hasValidImageSignature } = await import(
  '../src/middleware/upload.middleware.js'
);
const {
  generateRefreshToken,
  hashToken,
  signAccessToken,
  verifyAccessToken,
} = await import('../src/utils/jwt.js');
const { stripMongoOperators } = await import('../src/utils/sanitize.js');

describe('Security utilities', () => {
  it('signs and verifies JWT access tokens', () => {
    const token = signAccessToken({ id: 'user_123', role: 'user' });
    const payload = verifyAccessToken(token);
    assert.equal(payload.sub, 'user_123');
    assert.equal(payload.role, 'user');
    assert.equal(payload.tokenType, 'access');
  });

  it('hashes refresh tokens deterministically without storing raw values', () => {
    const raw = generateRefreshToken();
    const h1 = hashToken(raw);
    const h2 = hashToken(raw);
    assert.equal(h1, h2);
    assert.notEqual(h1, raw);
    assert.equal(h1.length, 64);
  });

  it('strips MongoDB operator keys to prevent NoSQL injection', () => {
    const cleaned = stripMongoOperators({
      email: 'driver@example.com',
      password: { $ne: '' },
      'nested.field': 'bad',
      preferences: { pressureUnit: 'PSI', $gt: 1 },
    });
    assert.deepEqual(cleaned, {
      email: 'driver@example.com',
      password: {},
      preferences: { pressureUnit: 'PSI' },
    });
  });

  it('validates image magic bytes and rejects spoofed files', () => {
    const jpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1,
    ]);
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const webp = Buffer.from('RIFF1234WEBP', 'ascii');
    const exe = Buffer.from('MZfakeexecutablecontent', 'ascii');

    assert.equal(hasValidImageSignature(jpeg), true);
    assert.equal(hasValidImageSignature(png), true);
    assert.equal(hasValidImageSignature(webp), true);
    assert.equal(hasValidImageSignature(exe), false);
  });

  it('enforces role-based authorization', () => {
    const guard = authorize('admin');
    let deniedError = null;
    guard({ user: { id: '1', role: 'user' } }, {}, (err) => {
      deniedError = err;
    });
    assert.equal(deniedError?.statusCode, 403);

    let allowedError = null;
    guard({ user: { id: '2', role: 'admin' } }, {}, (err) => {
      allowedError = err;
    });
    assert.equal(allowedError, undefined);
  });
});

describe('Express API middleware & routing', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('returns root service metadata and X-Request-Id header', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.ok(res.headers.get('x-request-id'));
    const body = await res.json();
    assert.equal(body.service, 'TyreTrack API');
    assert.equal(body.version, 'v1');
  });

  it('returns degraded 503 health envelope when MongoDB is disconnected', async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.data.database, 'disconnected');
  });

  it('rejects unauthenticated requests to protected routes with 401', async () => {
    const res = await fetch(`${baseUrl}/api/v1/vehicles`);
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'UNAUTHORIZED');
  });

  it('returns standard 404 envelope for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/v1/does-not-exist`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'ROUTE_NOT_FOUND');
  });

  it('validates login request body before hitting database', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.ok(Array.isArray(body.error.details));
    assert.ok(body.error.details.length >= 2);
  });

  it('blocks disallowed CORS origins', async () => {
    const res = await fetch(`${baseUrl}/`, {
      headers: { Origin: 'https://evil-site.example' },
    });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.equal(body.error.code, 'CORS_FORBIDDEN');
  });
});
