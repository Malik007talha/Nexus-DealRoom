import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { ROLES } from '../src/constants/index.js';
import { Proposal } from '../src/models/Proposal.js';
import { makePngDataUrl, sampleDeal, signedIn } from './helpers.js';

let mongod;
const app = createApp();
let rep; let otherRep; let manager;
let product; let deal;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
});

beforeEach(async () => {
  rep = await signedIn(app, ROLES.SALES_REP, 'Rep One');
  otherRep = await signedIn(app, ROLES.SALES_REP, 'Rep Two');
  manager = await signedIn(app, ROLES.SALES_MANAGER, 'Manager One');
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

async function sentProposal() {
  const { body } = await rep.agent.post('/api/quotations').send({ deal: deal.id, lines: [{ product: product.id, quantity: 1 }] });
  const quotation = body.quotation.id;
  await rep.agent.post(`/api/quotations/${quotation}/submit`).expect(200);
  await manager.agent.post(`/api/quotations/${quotation}/approve`).send({}).expect(200);
  const sent = await rep.agent.post('/api/proposals').send({ quotation }).expect(201);
  return { proposalId: sent.body.proposal.id, token: sent.body.link.split('/sign/')[1] };
}

const signWith = (token, headers = {}) =>
  request(app)
    .post(`/api/sign/${token}`)
    .set(headers)
    .send({ signerName: 'Bilal Ahmed', consent: true, signature: makePngDataUrl() });

describe('signature audit trail', () => {
  it('shows the rep who signed, when, from where, and the document fingerprints', async () => {
    const { proposalId, token } = await sentProposal();
    await signWith(token, { 'User-Agent': 'AuditBrowser/2.0' }).expect(200);

    const res = await rep.agent.get(`/api/proposals/${proposalId}/signature`);
    expect(res.status).toBe(200);
    const { signature } = res.body;
    expect(signature).toMatchObject({ signerName: 'Bilal Ahmed', consent: true, userAgent: 'AuditBrowser/2.0' });
    expect(signature.ip).toBeTruthy();
    expect(new Date(signature.signedAt).getTime()).not.toBeNaN();
    expect(signature.unsignedPdfSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(signature.signedPdfSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(signature.signatureImageSha256).toMatch(/^[0-9a-f]{64}$/);
    expect((await Proposal.findById(proposalId)).signedPdf.sha256).toBe(signature.signedPdfSha256);
  });

  it('never exposes server file paths', async () => {
    const { proposalId, token } = await sentProposal();
    await signWith(token).expect(200);
    const text = JSON.stringify((await rep.agent.get(`/api/proposals/${proposalId}/signature`)).body);
    ['proposals/', '.pdf', '.png', '/tmp', 'path'].forEach((leak) => expect(text).not.toContain(leak));
  });

  it('is private: other reps get 404, managers can see it, anonymous visitors cannot', async () => {
    const { proposalId, token } = await sentProposal();
    await signWith(token).expect(200);
    const url = `/api/proposals/${proposalId}/signature`;
    expect((await otherRep.agent.get(url)).status).toBe(404);
    expect((await manager.agent.get(url)).status).toBe(200);
    expect((await request(app).get(url)).status).toBe(401);
  });

  it('does not exist until the proposal is signed', async () => {
    const { proposalId } = await sentProposal();
    expect((await rep.agent.get(`/api/proposals/${proposalId}/signature`)).status).toBe(404);
  });

  it('records the real connection, ignoring a forged X-Forwarded-For header', async () => {
    const { proposalId, token } = await sentProposal();
    await signWith(token, { 'X-Forwarded-For': '203.0.113.99' }).expect(200);
    const { signature } = (await rep.agent.get(`/api/proposals/${proposalId}/signature`)).body;
    expect(signature.ip).not.toContain('203.0.113.99');
  });
});