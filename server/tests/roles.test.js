import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { APPROVAL_STATUS, ROLES } from '../src/constants/index.js';
import { User } from '../src/models/User.js';
import { sampleDeal, signedIn } from './helpers.js';

let mongod;
const app = createApp();
const SOME_ID = '64b64b64b64b64b64b64b64b';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
});

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await disconnectDb();
  await mongod.stop();
});

const staffEndpoints = [
  ['get', '/api/deals'],
  ['get', '/api/deals/summary'],
  ['get', '/api/deals/pipeline'],
  ['get', `/api/deals/${SOME_ID}`],
  ['post', '/api/deals', sampleDeal()],
  ['patch', `/api/deals/${SOME_ID}/stage`, { stage: 'Lost' }],
  ['get', '/api/products'],
  ['post', '/api/products', { name: 'Hack', unitPrice: 1, taxBps: 0 }],
  ['get', '/api/quotations'],
  ['post', '/api/quotations/preview', { lines: [] }],
  ['post', '/api/quotations', { deal: SOME_ID, lines: [] }],
  ['post', `/api/quotations/${SOME_ID}/approve`, {}],
  ['get', `/api/proposals?quotation=${SOME_ID}`],
  ['post', '/api/proposals', { quotation: SOME_ID }],
  ['get', `/api/proposals/${SOME_ID}/signature`],
  ['get', '/api/users/reps'],
];

describe.each([ROLES.CLIENT, ROLES.ADMIN])('a %s account', (role) => {
    it.each(staffEndpoints)('is refused on %s %s', async (...args) => {
        const [method, url, body] = args;
        const { agent } = await signedIn(app, role, 'Outside User');
      
        const req = agent[method](url);
        const res = body === undefined ? await req : await req.send(body);
      
        expect(res.status).toBe(403);
      });

  it('can still sign in and read its own account', async () => {
    const { agent } = await signedIn(app, role, 'Outside User');
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe(role);
  });
});

describe('staff accounts keep working', () => {
  it('lets reps and managers use the sales APIs', async () => {
    const rep = await signedIn(app, ROLES.SALES_REP, 'Rep One');
    const manager = await signedIn(app, ROLES.SALES_MANAGER, 'Manager One');
    expect((await rep.agent.get('/api/deals')).status).toBe(200);
    expect((await rep.agent.get('/api/products')).status).toBe(200);
    expect((await manager.agent.get('/api/quotations')).status).toBe(200);
    expect((await manager.agent.get('/api/users/reps')).status).toBe(200);
  });

  it('still returns 401 without a session', async () => {
    expect((await request(app).get('/api/deals')).status).toBe(401);
    expect((await request(app).get('/api/products')).status).toBe(401);
  });
});

describe('public sign-up', () => {
  const body = { name: 'Ayesha Khan', email: 'ayesha@example.com', password: 'Passw0rdOK' };

  it.each([ROLES.ADMIN, ROLES.CLIENT, ROLES.SALES_MANAGER])('cannot be used to choose the %s role', async (role) => {
    const res = await request(app).post('/api/auth/register').send({ ...body, role });
    expect(res.status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('account approval and status', () => {
  const credentials = { email: 'pending@example.com', password: 'Passw0rdOK' };
  const makeUser = async (overrides = {}) =>
    User.create({
      name: 'Status Tester',
      email: credentials.email,
      role: ROLES.SALES_REP,
      passwordHash: await bcrypt.hash(credentials.password, 4),
      ...overrides,
    });

  it.each([APPROVAL_STATUS.PENDING, APPROVAL_STATUS.REJECTED])('blocks sign-in while the account is %s', async (approvalStatus) => {
    await makeUser({ approvalStatus });
    const res = await request(app).post('/api/auth/login').send(credentials);
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Incorrect email or password');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('ends an existing session as soon as the account is rejected or disabled', async () => {
    const rep = await signedIn(app, ROLES.SALES_REP, 'Rep One');
    expect((await rep.agent.get('/api/deals')).status).toBe(200);

    await User.updateOne({ _id: rep.user._id }, { approvalStatus: APPROVAL_STATUS.REJECTED });
    expect((await rep.agent.get('/api/deals')).status).toBe(401);

    await User.updateOne({ _id: rep.user._id }, { approvalStatus: APPROVAL_STATUS.APPROVED, isActive: false });
    expect((await rep.agent.get('/api/deals')).status).toBe(401);
  });

  it('treats an older account with no approval value as approved', async () => {
    await mongoose.connection.collection('users').insertOne({
      name: 'Legacy User',
      email: credentials.email,
      passwordHash: await bcrypt.hash(credentials.password, 4),
      role: ROLES.SALES_REP,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const agent = request.agent(app);
    expect((await agent.post('/api/auth/login').send(credentials)).status).toBe(200);
    expect((await agent.get('/api/deals')).status).toBe(200);
  });

  it('records the last sign-in time', async () => {
    await makeUser();
    expect((await User.findOne({ email: credentials.email })).lastLoginAt).toBeUndefined();
    await request(app).post('/api/auth/login').send(credentials).expect(200);
    expect((await User.findOne({ email: credentials.email })).lastLoginAt).toBeInstanceOf(Date);
  });
});