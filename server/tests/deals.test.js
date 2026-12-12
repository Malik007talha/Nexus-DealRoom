import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { ROLES } from '../src/constants/index.js';
import { Deal } from '../src/models/Deal.js';
import { sampleDeal, signedIn } from './helpers.js';

let mongod;
const app = createApp();
let rep; let otherRep; let manager;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
});

beforeEach(async () => {
  rep = await signedIn(app, ROLES.SALES_REP, 'Rep One');
  otherRep = await signedIn(app, ROLES.SALES_REP, 'Rep Two');
  manager = await signedIn(app, ROLES.SALES_MANAGER, 'Manager One');
});

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await disconnectDb();
  await mongod.stop();
});

const createAs = (who, overrides) => who.agent.post('/api/deals').send(sampleDeal(overrides));

describe('access control', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/deals');
    expect(res.status).toBe(401);
  });

  it('creates a deal owned by the rep, starting at Lead', async () => {
    const res = await createAs(rep);
    expect(res.status).toBe(201);
    expect(res.body.deal.stage).toBe('Lead');
    expect(res.body.deal.owner.id).toBe(rep.user.id);
  });

  it('stops a rep assigning a deal to someone else', async () => {
    const res = await createAs(rep, { owner: otherRep.user.id });
    expect(res.status).toBe(403);
  });

  it('shows reps only their own deals but managers everything', async () => {
    await createAs(rep, { title: 'Mine' });
    await createAs(otherRep, { title: 'Theirs' });
    const mine = await rep.agent.get('/api/deals');
    expect(mine.body.deals.map((d) => d.title)).toEqual(['Mine']);
    const all = await manager.agent.get('/api/deals');
    expect(all.body.total).toBe(2);
  });

  it("reports another rep's deal as not found for read, edit and stage change", async () => {
    const { body } = await createAs(otherRep);
    const id = body.deal.id;
    expect((await rep.agent.get(`/api/deals/${id}`)).status).toBe(404);
    expect((await rep.agent.patch(`/api/deals/${id}`).send({ title: 'Hijack' })).status).toBe(404);
    expect((await rep.agent.patch(`/api/deals/${id}/stage`).send({ stage: 'Lost' })).status).toBe(404);
  });

  it('limits the rep list to managers', async () => {
    expect((await rep.agent.get('/api/users/reps')).status).toBe(403);
    const res = await manager.agent.get('/api/users/reps');
    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(2);
  });
});

describe('manager assignment', () => {
  it('requires an active sales rep as owner', async () => {
    expect((await createAs(manager)).status).toBe(400);
    expect((await createAs(manager, { owner: manager.user.id })).status).toBe(400);
    const ok = await createAs(manager, { owner: rep.user.id });
    expect(ok.status).toBe(201);
    expect(ok.body.deal.owner.id).toBe(rep.user.id);
  });

  it('lets a manager reassign a deal, which removes the old owner\'s access', async () => {
    const { body } = await createAs(rep);
    const res = await manager.agent.patch(`/api/deals/${body.deal.id}`).send({ owner: otherRep.user.id });
    expect(res.status).toBe(200);
    expect((await rep.agent.get(`/api/deals/${body.deal.id}`)).status).toBe(404);
    expect((await otherRep.agent.get(`/api/deals/${body.deal.id}`)).status).toBe(200);
  });
});

describe('stages', () => {
  it('refuses to set Won by hand', async () => {
    const { body } = await createAs(rep);
    const res = await rep.agent.patch(`/api/deals/${body.deal.id}/stage`).send({ stage: 'Won' });
    expect(res.status).toBe(400);
  });

  it('stores a lost reason and clears it when reopened', async () => {
    const { body } = await createAs(rep);
    const id = body.deal.id;
    const lost = await rep.agent.patch(`/api/deals/${id}/stage`).send({ stage: 'Lost', lostReason: 'Budget cut' });
    expect(lost.body.deal.lostReason).toBe('Budget cut');
    const reopened = await rep.agent.patch(`/api/deals/${id}/stage`).send({ stage: 'Qualified' });
    expect(reopened.body.deal.lostReason).toBe('');
    expect(reopened.body.deal.stage).toBe('Qualified');
  });

  it('locks won deals against edits and stage changes', async () => {
    const { body } = await createAs(rep);
    await Deal.updateOne({ _id: body.deal.id }, { stage: 'Won' });
    expect((await rep.agent.patch(`/api/deals/${body.deal.id}`).send({ title: 'Changed' })).status).toBe(409);
    expect((await rep.agent.patch(`/api/deals/${body.deal.id}/stage`).send({ stage: 'Lost' })).status).toBe(409);
  });
});

describe('validation', () => {
  it.each([
    ['negative value', { value: -1 }],
    ['fractional minor units', { value: 10.5 }],
    ['bad client email', { client: { name: 'Bilal', email: 'nope' } }],
    ['unknown field', { stage: 'Won' }],
    ['short title', { title: 'x' }],
  ])('rejects %s', async (_label, overrides) => {
    expect((await createAs(rep, overrides)).status).toBe(400);
  });

  it('rejects a malformed id', async () => {
    expect((await rep.agent.get('/api/deals/not-an-id')).status).toBe(400);
  });
});

describe('listing', () => {
  beforeEach(async () => {
    await createAs(rep, { title: 'Alpha', value: 100 });
    await createAs(rep, { title: 'Bravo (pilot)', value: 900, client: { name: 'Zed Corp' } });
    const c = await createAs(rep, { title: 'Charlie', value: 500 });
    await rep.agent.patch(`/api/deals/${c.body.deal.id}/stage`).send({ stage: 'Qualified' });
  });

  it('filters by stage and sorts by value', async () => {
    const byStage = await rep.agent.get('/api/deals?stage=Qualified');
    expect(byStage.body.deals.map((d) => d.title)).toEqual(['Charlie']);
    const sorted = await rep.agent.get('/api/deals?sort=value&dir=asc');
    expect(sorted.body.deals.map((d) => d.value)).toEqual([100, 500, 900]);
  });

  it('searches title and client, and treats regex characters literally', async () => {
    expect((await rep.agent.get('/api/deals?search=zed')).body.total).toBe(1);
    const paren = await rep.agent.get('/api/deals?search=(pilot');
    expect(paren.status).toBe(200);
    expect(paren.body.total).toBe(1);
  });

  it('paginates', async () => {
    const res = await rep.agent.get('/api/deals?limit=2&page=2');
    expect(res.body.deals).toHaveLength(1);
    expect(res.body.pages).toBe(2);
  });

  it('rejects a sort field outside the allow-list', async () => {
    expect((await rep.agent.get('/api/deals?sort=owner')).status).toBe(400);
  });

  it('summarises by stage, scoped to the caller', async () => {
    await createAs(otherRep, { value: 700 });
    const mine = await rep.agent.get('/api/deals/summary');
    expect(mine.body.stages.find((s) => s.stage === 'Lead')).toEqual({ stage: 'Lead', count: 2, value: 1000 });
    const all = await manager.agent.get('/api/deals/summary');
    expect(all.body.stages.find((s) => s.stage === 'Lead').count).toBe(3);
  });

  it('serves the pipeline view scoped to the caller', async () => {
    const res = await rep.agent.get('/api/deals/pipeline');
    expect(res.body.deals).toHaveLength(3);
    expect(res.body.truncated).toBe(false);
  });
});
