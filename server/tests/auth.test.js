import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { ROLES } from '../src/constants/index.js';
import { User } from '../src/models/User.js';

let mongod;
const app = createApp();
const creds = { name: 'Ayesha Khan', email: 'ayesha@example.com', password: 'Passw0rdOK' };

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
  await User.init();
});

afterEach(async () => {
  await mongoose.connection.collection('users').deleteMany({});
});

afterAll(async () => {
  await disconnectDb();
  await mongod.stop();
});

describe('POST /api/auth/register', () => {
  it('creates a sales rep, sets an httpOnly cookie, and hides the hash', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe(ROLES.SALES_REP);
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  it('ignores an attempt to self-assign the manager role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...creds, role: ROLES.SALES_MANAGER });
    expect(res.status).toBe(400); // strict schema rejects unknown keys
    expect(await User.countDocuments()).toBe(0);
  });

  it('rejects duplicate emails and weak passwords', async () => {
    await request(app).post('/api/auth/register').send(creds);
    const dup = await request(app).post('/api/auth/register').send(creds);
    expect(dup.status).toBe(409);
    const weak = await request(app)
      .post('/api/auth/register')
      .send({ ...creds, email: 'b@example.com', password: 'short' });
    expect(weak.status).toBe(400);
  });
});

describe('POST /api/auth/login and session', () => {
  it('logs in, returns the current user, and logs out', async () => {
    await request(app).post('/api/auth/register').send(creds);
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ email: creds.email, password: creds.password });
    expect(login.status).toBe(200);
    expect((await agent.get('/api/auth/me')).body.user.email).toBe(creds.email);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('returns the same error for wrong password and unknown email', async () => {
    await request(app).post('/api/auth/register').send(creds);
    const wrong = await request(app).post('/api/auth/login').send({ email: creds.email, password: 'WrongPass1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'x@example.com', password: 'WrongPass1' });
    expect(wrong.status).toBe(401);
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it('blocks deactivated users with an existing session', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(creds);
    await User.updateOne({ email: creds.email }, { isActive: false });
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('rejects requests without a cookie', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
  });
});
