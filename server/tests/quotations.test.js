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
let rep; let otherRep; let manager; let otherManager;
let widget; let service; let deal;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
});

beforeEach(async () => {
  rep = await signedIn(app, ROLES.SALES_REP, 'Rep One');
  otherRep = await signedIn(app, ROLES.SALES_REP, 'Rep Two');
  manager = await signedIn(app, ROLES.SALES_MANAGER, 'Manager One');
  otherManager = await signedIn(app, ROLES.SALES_MANAGER, 'Manager Two');

  widget = (await manager.agent.post('/api/products').send({ name: 'Widget', unitPrice: 50000, taxBps: 1600 })).body.product;
  service = (await manager.agent.post('/api/products').send({ name: 'Support', unitPrice: 25000, taxBps: 0 })).body.product;
  deal = (await rep.agent.post('/api/deals').send(sampleDeal())).body.deal;
});

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await disconnectDb();
  await mongod.stop();
});

const body = (overrides = {}) => ({
  deal: deal.id,
  lines: [{ product: widget.id, quantity: 2 }, { product: service.id, quantity: 1 }],
  discount: { kind: 'percent', value: 1000 },
  ...overrides,
});
const create = (who, overrides) => who.agent.post('/api/quotations').send(body(overrides));

/** Creates a quotation as the rep and submits it. */
async function submitted() {
  const { body: created } = await create(rep);
  await rep.agent.post(`/api/quotations/${created.quotation.id}/submit`).expect(200);
  return created.quotation.id;
}

describe('products', () => {
  it('lets only managers change the catalogue', async () => {
    expect((await rep.agent.post('/api/products').send({ name: 'Hack', unitPrice: 1, taxBps: 0 })).status).toBe(403);
    expect((await rep.agent.patch(`/api/products/${widget.id}`).send({ unitPrice: 1 })).status).toBe(403);
  });

  it('shows reps only active products and managers everything on request', async () => {
    await manager.agent.patch(`/api/products/${service.id}`).send({ active: false });
    expect((await rep.agent.get('/api/products')).body.products).toHaveLength(1);
    expect((await rep.agent.get('/api/products?all=true')).body.products).toHaveLength(1);
    expect((await manager.agent.get('/api/products?all=true')).body.products).toHaveLength(2);
  });
});

describe('creating and pricing', () => {
  it('computes totals on the server from product prices', async () => {
    const res = await create(rep);
    expect(res.status).toBe(201);
    expect(res.body.quotation.number).toBe('Q-0001');
    expect(res.body.quotation.status).toBe('draft');
    expect(res.body.quotation.totals).toEqual({ subtotal: 125000, discount: 12500, tax: 14400, total: 126900 });
  });

  it('refuses client-supplied prices and totals', async () => {
    const withPrice = body({ lines: [{ product: widget.id, quantity: 1, unitPrice: 1 }] });
    expect((await rep.agent.post('/api/quotations').send(withPrice)).status).toBe(400);
    expect((await rep.agent.post('/api/quotations').send({ ...body(), totals: { total: 1 } })).status).toBe(400);
  });

  it('previews the same figures without saving', async () => {
    const { lines, discount } = body();
    const res = await rep.agent.post('/api/quotations/preview').send({ lines, discount });
    expect(res.body.totals.total).toBe(126900);
    expect((await rep.agent.get('/api/quotations')).body.total).toBe(0);
  });

  it('rejects duplicate lines, inactive products and oversize discounts', async () => {
    const dup = body({ lines: [{ product: widget.id, quantity: 1 }, { product: widget.id, quantity: 2 }] });
    expect((await rep.agent.post('/api/quotations').send(dup)).status).toBe(400);
    await manager.agent.patch(`/api/products/${service.id}`).send({ active: false });
    expect((await create(rep)).status).toBe(400);
    expect((await create(rep, { lines: [{ product: widget.id, quantity: 1 }], discount: { kind: 'fixed', value: 999999 } })).status).toBe(400);
    expect((await create(rep, { discount: { kind: 'percent', value: 10001 } })).status).toBe(400);
  });

  it("keeps another rep's deals off limits", async () => {
    expect((await create(otherRep)).status).toBe(404);
  });

  it('blocks quotations on lost and won deals', async () => {
    await rep.agent.patch(`/api/deals/${deal.id}/stage`).send({ stage: 'Lost' });
    expect((await create(rep)).status).toBe(409);
    await Deal.updateOne({ _id: deal.id }, { stage: 'Won' });
    expect((await create(rep)).status).toBe(409);
  });

  it('numbers quotations sequentially', async () => {
    await create(rep);
    expect((await create(rep)).body.quotation.number).toBe('Q-0002');
  });
});

describe('visibility', () => {
  it('scopes reads to the deal owner, with managers seeing everything', async () => {
    const { body: q } = await create(rep);
    const id = q.quotation.id;
    expect((await otherRep.agent.get(`/api/quotations/${id}`)).status).toBe(404);
    expect((await otherRep.agent.patch(`/api/quotations/${id}`).send({ terms: 'x' })).status).toBe(404);
    expect((await otherRep.agent.post(`/api/quotations/${id}/submit`)).status).toBe(404);
    expect((await otherRep.agent.get('/api/quotations')).body.total).toBe(0);
    expect((await rep.agent.get('/api/quotations')).body.total).toBe(1);
    expect((await manager.agent.get(`/api/quotations/${id}`)).status).toBe(200);
    expect((await rep.agent.get(`/api/quotations?deal=${deal.id}`)).body.total).toBe(1);
    expect((await otherRep.agent.get(`/api/quotations?deal=${deal.id}`)).status).toBe(404);
  });
});

describe('approval workflow', () => {
  it('requires at least one line to submit', async () => {
    const { body: q } = await create(rep, { lines: [] });
    expect((await rep.agent.post(`/api/quotations/${q.quotation.id}/submit`)).status).toBe(400);
  });

  it('lets a manager approve, records history and locks the quotation', async () => {
    const id = await submitted();
    expect((await rep.agent.post(`/api/quotations/${id}/approve`).send({})).status).toBe(403);

    const res = await manager.agent.post(`/api/quotations/${id}/approve`).send({ comment: 'Looks good' });
    expect(res.status).toBe(200);
    expect(res.body.quotation.status).toBe('approved');

    const detail = await rep.agent.get(`/api/quotations/${id}`);
    expect(detail.body.approvals).toHaveLength(1);
    expect(detail.body.approvals[0]).toMatchObject({ decision: 'approved', comment: 'Looks good', totalAtDecision: 126900 });
    expect(detail.body.approvals[0].reviewer.name).toBe('Manager One');

    expect((await rep.agent.patch(`/api/quotations/${id}`).send({ terms: 'late change' })).status).toBe(409);
    expect((await rep.agent.delete(`/api/quotations/${id}`)).status).toBe(409);
  });

  it('blocks approving your own quotation, even for managers', async () => {
    const { body: q } = await create(manager);
    await manager.agent.post(`/api/quotations/${q.quotation.id}/submit`).expect(200);
    expect((await manager.agent.post(`/api/quotations/${q.quotation.id}/approve`).send({})).status).toBe(403);
    expect((await otherManager.agent.post(`/api/quotations/${q.quotation.id}/approve`).send({})).status).toBe(200);
  });

  it('only decides quotations that are pending, and only once', async () => {
    const { body: q } = await create(rep);
    expect((await manager.agent.post(`/api/quotations/${q.quotation.id}/approve`).send({})).status).toBe(409);
    const id = await submitted();
    await manager.agent.post(`/api/quotations/${id}/approve`).send({}).expect(200);
    expect((await otherManager.agent.post(`/api/quotations/${id}/reject`).send({ comment: 'Too late' })).status).toBe(409);
  });

  it('requires a comment to reject, then lets the rep fix and resubmit', async () => {
    const id = await submitted();
    expect((await manager.agent.post(`/api/quotations/${id}/reject`).send({})).status).toBe(400);
    const rejected = await manager.agent.post(`/api/quotations/${id}/reject`).send({ comment: 'Discount too deep' });
    expect(rejected.body.quotation.status).toBe('rejected');

    const edited = await rep.agent.patch(`/api/quotations/${id}`).send({ discount: { kind: 'percent', value: 500 } });
    expect(edited.body.quotation.status).toBe('draft');
    expect((await rep.agent.post(`/api/quotations/${id}/submit`)).status).toBe(200);
    await manager.agent.post(`/api/quotations/${id}/approve`).send({}).expect(200);
    const history = (await manager.agent.get(`/api/quotations/${id}`)).body.approvals;
    expect(history.map((a) => a.decision)).toEqual(['rejected', 'approved']);
  });

  it('does not let a rep edit a quotation that is waiting for approval', async () => {
    const id = await submitted();
    expect((await rep.agent.patch(`/api/quotations/${id}`).send({ terms: 'sneaky' })).status).toBe(409);
  });

  it('lists the pending queue for managers', async () => {
    await submitted();
    await create(rep);
    const res = await manager.agent.get('/api/quotations?status=pending_approval');
    expect(res.body.total).toBe(1);
  });
});

describe('revisions', () => {
  it('creates a new version that supersedes the old one once approved', async () => {
    const id = await submitted();
    await manager.agent.post(`/api/quotations/${id}/approve`).send({}).expect(200);

    const revised = await rep.agent.post(`/api/quotations/${id}/revise`);
    expect(revised.status).toBe(201);
    expect(revised.body.quotation).toMatchObject({ number: 'Q-0001', version: 2, status: 'draft' });
    expect((await rep.agent.post(`/api/quotations/${id}/revise`)).status).toBe(409);

    const v2 = revised.body.quotation.id;
    await rep.agent.post(`/api/quotations/${v2}/submit`).expect(200);
    await manager.agent.post(`/api/quotations/${v2}/approve`).send({}).expect(200);
    expect((await manager.agent.get(`/api/quotations/${id}`)).body.quotation.status).toBe('superseded');
  });

  it('only revises approved quotations', async () => {
    const { body: q } = await create(rep);
    expect((await rep.agent.post(`/api/quotations/${q.quotation.id}/revise`)).status).toBe(409);
  });

  it('deletes drafts', async () => {
    const { body: q } = await create(rep);
    expect((await rep.agent.delete(`/api/quotations/${q.quotation.id}`)).status).toBe(204);
    expect((await rep.agent.get(`/api/quotations/${q.quotation.id}`)).status).toBe(404);
  });
});

describe('authentication', () => {
  it('requires a session', async () => {
    expect((await request(app).get('/api/quotations')).status).toBe(401);
    expect((await request(app).get('/api/products')).status).toBe(401);
  });
});
