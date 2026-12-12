// Locks in how forgot-password and reset-password behave today, so later changes cannot break them unnoticed.
import { jest } from '@jest/globals';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

// The real email service is replaced, so no test ever sends a message.
const sendPasswordResetEmail = jest.fn();
jest.unstable_mockModule('../src/services/email.service.js', () => ({ sendPasswordResetEmail }));

const { createApp } = await import('../src/app.js');
const { connectDb, disconnectDb } = await import('../src/config/db.js');
const { ROLES } = await import('../src/constants/index.js');
const { User } = await import('../src/models/User.js');

let mongod;
const app = createApp();
const EMAIL = 'reset@example.com';
const OLD_PASSWORD = 'OldPassw0rd';
const NEW_PASSWORD = 'NewPassw0rd';
const GENERIC_MESSAGE = 'If an account exists with this email, a password reset link has been sent.';
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
});

beforeEach(() => {
  sendPasswordResetEmail.mockReset();
  sendPasswordResetEmail.mockResolvedValue(undefined);
});

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await disconnectDb();
  await mongod.stop();
});

async function makeUser(overrides = {}) {
  return User.create({
    name: 'Reset Tester',
    email: EMAIL,
    role: ROLES.SALES_REP,
    passwordHash: await bcrypt.hash(OLD_PASSWORD, 4),
    ...overrides,
  });
}

const storedReset = () => User.findOne({ email: EMAIL }).select('+passwordResetTokenHash +passwordResetExpiresAt');
const forgot = (email = EMAIL) => request(app).post('/api/auth/forgot-password').send({ email });
const reset = (token, password = NEW_PASSWORD) => request(app).post('/api/auth/reset-password').send({ token, password });

/** Asks for a reset and returns the plain token that was put in the emailed link. */
async function requestToken() {
  await forgot().expect(200);
  const [, url] = sendPasswordResetEmail.mock.calls.at(-1);
  return url.split('/reset-password/')[1];
}

describe('forgot password', () => {
  it('emails a one-time link and stores only its hash, valid for 15 minutes', async () => {
    await makeUser();
    const res = await forgot();
    expect(res.status).toBe(200);
    expect(res.body.message).toBe(GENERIC_MESSAGE);

    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    const [to, url] = sendPasswordResetEmail.mock.calls[0];
    expect(to).toBe(EMAIL);
    expect(url).toMatch(/^http:\/\/localhost:5173\/reset-password\/[0-9a-f]{64}$/);

    const token = url.split('/reset-password/')[1];
    const stored = await storedReset();
    expect(stored.passwordResetTokenHash).toBe(sha256(token));
    expect(stored.passwordResetTokenHash).not.toBe(token);
    const minutes = (stored.passwordResetExpiresAt.getTime() - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);
  });

  it('answers an unknown email exactly like a known one, and sends nothing', async () => {
    const res = await forgot('nobody@example.com');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe(GENERIC_MESSAGE);
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('sends nothing to a disabled account', async () => {
    await makeUser({ isActive: false });
    const res = await forgot();
    expect(res.body.message).toBe(GENERIC_MESSAGE);
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    expect((await storedReset()).passwordResetTokenHash).toBeUndefined();
  });

  it('leaves no usable token behind when the email cannot be sent', async () => {
    await makeUser();
    sendPasswordResetEmail.mockRejectedValueOnce(new Error('SMTP is down'));
    await forgot();
    const stored = await storedReset();
    expect(stored.passwordResetTokenHash).toBeUndefined();
    expect(stored.passwordResetExpiresAt).toBeUndefined();
  });

  it('rejects a malformed request', async () => {
    expect((await request(app).post('/api/auth/forgot-password').send({ email: 'nope' })).status).toBe(400);
    expect((await request(app).post('/api/auth/forgot-password').send({ email: EMAIL, extra: 1 })).status).toBe(400);
  });
});

describe('reset password', () => {
  it('sets the new password, retires the old one, and clears the token', async () => {
    await makeUser();
    const token = await requestToken();

    const res = await reset(token);
    expect(res.status).toBe(200);

    const after = await storedReset();
    expect(after.passwordResetTokenHash).toBeUndefined();
    expect(after.passwordResetExpiresAt).toBeUndefined();

    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: NEW_PASSWORD })).status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: OLD_PASSWORD })).status).toBe(401);
  });

  it('works only once per link', async () => {
    await makeUser();
    const token = await requestToken();
    expect((await reset(token)).status).toBe(200);
    expect((await reset(token, 'AnotherPassw0rd')).status).toBe(400);
  });

  it('rejects an expired link', async () => {
    await makeUser();
    const token = await requestToken();
    await User.updateOne({ email: EMAIL }, { passwordResetExpiresAt: new Date(Date.now() - 1000) });
    expect((await reset(token)).status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: OLD_PASSWORD })).status).toBe(200);
  });

  it('rejects an unknown token', async () => {
    await makeUser();
    expect((await reset('a'.repeat(64))).status).toBe(400);
  });

  it('rejects a link for an account that has since been disabled', async () => {
    await makeUser();
    const token = await requestToken();
    await User.updateOne({ email: EMAIL }, { isActive: false });
    expect((await reset(token)).status).toBe(400);
  });

  it.each([
    ['too short', 'Ab1'],
    ['no number', 'OnlyLettersHere'],
    ['no letter', '1234567890'],
  ])('rejects a password that is %s', async (_label, password) => {
    await makeUser();
    const token = await requestToken();
    expect((await reset(token, password)).status).toBe(400);
    expect((await storedReset()).passwordResetTokenHash).toBe(sha256(token));
  });

  it('rejects a request with no token or extra fields', async () => {
    expect((await request(app).post('/api/auth/reset-password').send({ password: NEW_PASSWORD })).status).toBe(400);
    expect((await request(app).post('/api/auth/reset-password').send({ token: 'x', password: NEW_PASSWORD, role: 'admin' })).status).toBe(400);
  });
});