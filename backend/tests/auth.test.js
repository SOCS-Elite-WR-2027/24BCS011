import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.ENABLE_SCHEDULER = 'false';

const { createApp } = await import('../src/app.js');
const { PasswordResetToken } = await import(
  '../src/models/passwordResetToken.model.js'
);
const { EmailVerificationToken } = await import(
  '../src/models/emailVerificationToken.model.js'
);
const { hashToken } = await import('../src/utils/jwt.js');

describe('Password reset schema & validation', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('validates PasswordResetToken schema with hashed token and TTL', () => {
    const doc = new PasswordResetToken({
      userId: new mongoose.Types.ObjectId(),
      tokenHash: hashToken('sample-raw-reset-token'),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });
    assert.equal(doc.validateSync(), undefined);
    assert.equal(doc.usedAt, null);
    assert.equal(doc.tokenHash.length, 64);
  });

  it('rejects invalid email on forgot-password with 400', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad-email' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects weak password or short token on reset-password with 400', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'short', newPassword: 'weak' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.ok(body.error.details.length >= 2);
  });

  it('enforces letter + number rule on reset-password', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: 'a'.repeat(32),
        newPassword: 'onlyletterslongenough',
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('validates EmailVerificationToken schema and verify/resend endpoints', async () => {
    const doc = new EmailVerificationToken({
      userId: new mongoose.Types.ObjectId(),
      tokenHash: hashToken('sample-verify-token'),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    assert.equal(doc.validateSync(), undefined);
    assert.equal(doc.usedAt, null);

    const badVerify = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'short' }),
    });
    assert.equal(badVerify.status, 400);

    const badResend = await fetch(
      `${baseUrl}/api/v1/auth/resend-verification`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email' }),
      },
    );
    assert.equal(badResend.status, 400);
  });

  it('validates phoneNumber and strong password on register', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alex Driver',
        email: 'alex@example.com',
        phoneNumber: 'invalid',
        password: 'weak',
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });
});
