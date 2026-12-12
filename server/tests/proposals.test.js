import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { ROLES } from '../src/constants/index.js';
import { Proposal } from '../src/models/Proposal.js';
import { hashToken, sha256 } from '../src/utils/tokens.js';
import { sampleDeal, signedIn } from './helpers.js';

let mongod;
const app = createApp();
let rep; let otherRep; let manager; let otherManager;
let product; let deal;

const binary = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
});

beforeEach(async () => {
  rep = await signedIn(app, ROLES.SALES_REP, 'Rep One');
  otherRep = await signedIn(app, ROLES.SALES_REP, 'Rep Two');
  manager = await signedIn(app, ROLES.SALES_MANAGER, 'Manager One');
  otherManager = await signedIn(app, ROLES.SALES_MANAGER, 'Manager Two');
  product = (await manager.agent.post('/api/products').send({ name: 'Widget', unitPrice: 50000, taxBps: 1600 })).body.product;
  deal = (await rep.agent.post('/api/deals').send(sampleDeal())).body.deal;
});

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await disconnectDb();
  await mongod.stop();
});

/** Creates a quotation as the rep, submits it, and has a manager approve it. */
async function approvedQuotation(overrides = {}) {
  const { body } = await rep.agent.post('/api/quotations').send({
    deal: deal.id,
    lines: [{ product: product.id, quantity: 2 }],
    terms: 'Payment within 30 days.',
    ...overrides,
  });
  const id = body.quotation.id;
  await rep.agent.post(`/api/quotations/${id}/submit`).expect(200);
  await manager.agent.post(`/api/quotations/${id}/approve`).send({}).expect(200);
  return id;
}

const sendProposal = (who, quotation) => who.agent.post('/api/proposals').send({ quotation });

describe('creating a proposal', () => {
  it('requires an approved quotation', async () => {
    const { body } = await rep.agent.post('/api/quotations').send({ deal: deal.id, lines: [{ product: product.id, quantity: 1 }] });
    expect((await sendProposal(rep, body.quotation.id)).status).toBe(409);
  });

  it('returns a secret link, stores only its hash, and marks the quotation sent', async () => {
    const quotation = await approvedQuotation();
    const res = await sendProposal(rep, quotation);
    expect(res.status).toBe(201);
    expect(res.body.link).toMatch(/^http:\/\/localhost:5173\/sign\/[A-Za-z0-9_-]{43}$/);

    const token = res.body.link.split('/sign/')[1];
    const stored = await Proposal.findById(res.body.proposal.id);
    expect(stored.tokenHash).toBe(hashToken(token));
    expect(stored.tokenHash).not.toContain(token);
    expect(res.body.proposal.tokenHash).toBeUndefined();
    expect(res.body.proposal.snapshot).toBeUndefined();

    expect((await rep.agent.get(`/api/quotations/${quotation}`)).body.quotation.status).toBe('sent');
  });

  it('moves a Lead deal to Proposal', async () => {
    await sendProposal(rep, await approvedQuotation());
    expect((await rep.agent.get(`/api/deals/${deal.id}`)).body.deal.stage).toBe('Proposal');
  });

  it('does not move a deal that is already further along', async () => {
    await rep.agent.patch(`/api/deals/${deal.id}/stage`).send({ stage: 'Negotiation' });
    await sendProposal(rep, await approvedQuotation());
    expect((await rep.agent.get(`/api/deals/${deal.id}`)).body.deal.stage).toBe('Negotiation');
  });

  it('refuses a second live link for the same quotation', async () => {
    const quotation = await approvedQuotation();
    await sendProposal(rep, quotation).expect(201);
    expect((await sendProposal(rep, quotation)).status).toBe(409);
  });

  it("keeps another rep out, but lets a manager send", async () => {
    const quotation = await approvedQuotation();
    expect((await sendProposal(otherRep, quotation)).status).toBe(404);
    expect((await sendProposal(otherManager, quotation)).status).toBe(201);
  });

  it('locks a sent quotation against edits and revisions', async () => {
    const quotation = await approvedQuotation();
    await sendProposal(rep, quotation).expect(201);
    expect((await rep.agent.patch(`/api/quotations/${quotation}`).send({ terms: 'changed' })).status).toBe(409);
    expect((await rep.agent.post(`/api/quotations/${quotation}/revise`)).status).toBe(409);
  });

  it('rejects a malformed quotation id', async () => {
    expect((await sendProposal(rep, 'nope')).status).toBe(400);
  });
});

describe('the PDF', () => {
  it('is a real PDF whose fingerprint matches the stored record', async () => {
    const { body } = await sendProposal(rep, await approvedQuotation());
    const res = await rep.agent.get(`/api/proposals/${body.proposal.id}/pdf`).buffer(true).parse(binary);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(res.body.toString('latin1')).toContain('%%EOF');

    const stored = await Proposal.findById(body.proposal.id);
    expect(sha256(res.body)).toBe(stored.pdf.sha256);
  });

  it('is generated for a long quotation that needs several pages', async () => {
    const lines = [];
    for (let i = 0; i < 30; i += 1) {
      const p = (await manager.agent.post('/api/products').send({
        name: `Product number ${i + 1}`,
        description: 'A reasonably long description that wraps onto a second line in the table.',
        unitPrice: 10000 + i,
        taxBps: 1600,
      })).body.product;
      lines.push({ product: p.id, quantity: i + 1 });
    }
    const quotation = await approvedQuotation({ lines, terms: 'Term clause. '.repeat(150) });
    const { body, status } = await sendProposal(rep, quotation);
    expect(status).toBe(201);
    const res = await rep.agent.get(`/api/proposals/${body.proposal.id}/pdf`).buffer(true).parse(binary);
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('is private to people who can reach the deal', async () => {
    const { body } = await sendProposal(rep, await approvedQuotation());
    const url = `/api/proposals/${body.proposal.id}/pdf`;
    expect((await otherRep.agent.get(url)).status).toBe(404);
    expect((await manager.agent.get(url)).status).toBe(200);
    expect((await request(app).get(url)).status).toBe(401);
  });

  it('has no signed version until the client signs', async () => {
    const { body } = await sendProposal(rep, await approvedQuotation());
    expect((await rep.agent.get(`/api/proposals/${body.proposal.id}/pdf?signed=true`)).status).toBe(404);
  });
});

describe('listing and revoking', () => {
  it('lists proposals without secrets', async () => {
    const quotation = await approvedQuotation();
    await sendProposal(rep, quotation);
    const res = await rep.agent.get(`/api/proposals?quotation=${quotation}`);
    expect(res.body.proposals).toHaveLength(1);
    expect(res.body.proposals[0].tokenHash).toBeUndefined();
    expect(res.body.proposals[0].snapshot).toBeUndefined();
    expect((await otherRep.agent.get(`/api/proposals?quotation=${quotation}`)).status).toBe(404);
  });

  it('revokes a link, frees the quotation, and allows a new link', async () => {
    const quotation = await approvedQuotation();
    const first = await sendProposal(rep, quotation);
    const revoked = await rep.agent.post(`/api/proposals/${first.body.proposal.id}/revoke`);
    expect(revoked.status).toBe(200);
    expect(revoked.body.proposal.status).toBe('revoked');
    expect((await rep.agent.get(`/api/quotations/${quotation}`)).body.quotation.status).toBe('approved');

    const second = await sendProposal(rep, quotation);
    expect(second.status).toBe(201);
    expect(second.body.link).not.toBe(first.body.link);
  });

  it('cannot revoke twice, and other reps cannot revoke at all', async () => {
    const { body } = await sendProposal(rep, await approvedQuotation());
    const url = `/api/proposals/${body.proposal.id}/revoke`;
    expect((await otherRep.agent.post(url)).status).toBe(404);
    expect((await rep.agent.post(url)).status).toBe(200);
    expect((await rep.agent.post(url)).status).toBe(409);
  });
});