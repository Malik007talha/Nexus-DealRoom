import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { ROLES } from '../src/constants/index.js';
import { Proposal } from '../src/models/Proposal.js';
import { Signature } from '../src/models/Signature.js';
import { sha256 } from '../src/utils/tokens.js';
import { makePngDataUrl, sampleDeal, signedIn } from './helpers.js';

let mongod;
const app = createApp();
let rep; let otherRep; let manager;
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

/** Approves a quotation and sends it, returning everything a test needs. */
async function sentProposal() {
  const { body } = await rep.agent.post('/api/quotations').send({
    deal: deal.id,
    lines: [{ product: product.id, quantity: 2 }],
    terms: 'Payment within 30 days.',
  });
  const quotation = body.quotation.id;
  await rep.agent.post(`/api/quotations/${quotation}/submit`).expect(200);
  await manager.agent.post(`/api/quotations/${quotation}/approve`).send({}).expect(200);
  const sent = await rep.agent.post('/api/proposals').send({ quotation }).expect(201);
  return { quotation, proposalId: sent.body.proposal.id, token: sent.body.link.split('/sign/')[1] };
}

const signBody = (overrides = {}) => ({
  signerName: 'Bilal Ahmed',
  consent: true,
  signature: makePngDataUrl(),
  ...overrides,
});
const sign = (token, overrides) => request(app).post(`/api/sign/${token}`).send(signBody(overrides));

describe('viewing a proposal', () => {
  it('needs no login and shows only what the client should see', async () => {
    const { token, proposalId, quotation } = await sentProposal();
    const res = await request(app).get(`/api/sign/${token}`);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body.status).toBe('active');
    expect(res.body.proposal).toMatchObject({
      number: 'Q-0001',
      dealTitle: 'Website redesign',
      client: { name: 'Bilal Ahmed', company: 'Orbit Tech' },
      totals: { subtotal: 100000, discount: 0, tax: 16000, total: 116000 },
    });

    const text = JSON.stringify(res.body);
    [proposalId, quotation, deal.id, 'tokenHash', 'bilal@orbit.example', '@example.com'].forEach((secret) => {
      expect(text).not.toContain(secret);
    });
  });

  it('records the first view', async () => {
    const { token, proposalId } = await sentProposal();
    expect((await Proposal.findById(proposalId)).viewedAt).toBeUndefined();
    await request(app).get(`/api/sign/${token}`);
    expect((await Proposal.findById(proposalId)).viewedAt).toBeInstanceOf(Date);
  });

  it('treats unknown and malformed links the same way', async () => {
    expect((await request(app).get(`/api/sign/${'a'.repeat(43)}`)).status).toBe(404);
    expect((await request(app).get('/api/sign/short')).status).toBe(404);
    expect((await request(app).post('/api/sign/short').send(signBody())).status).toBe(404);
  });

  it('serves the unsigned PDF to the link holder', async () => {
    const { token, proposalId } = await sentProposal();
    const res = await request(app).get(`/api/sign/${token}/pdf`).buffer(true).parse(binary);
    expect(res.status).toBe(200);
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(sha256(res.body)).toBe((await Proposal.findById(proposalId)).pdf.sha256);
    expect((await request(app).get(`/api/sign/${token}/pdf?signed=true`)).status).toBe(404);
  });
});

describe('signing', () => {
  it('stores the signature, the signed PDF and the audit record, and marks the deal Won', async () => {
    const { token, proposalId, quotation } = await sentProposal();
    const res = await sign(token).set('User-Agent', 'TestBrowser/1.0');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'signed', signerName: 'Bilal Ahmed' });

    const proposal = await Proposal.findById(proposalId);
    expect(proposal.status).toBe('signed');
    const record = await Signature.findOne({ proposal: proposalId });
    expect(record).toMatchObject({ signerName: 'Bilal Ahmed', consent: true, userAgent: 'TestBrowser/1.0' });
    expect(record.ip).toBeTruthy();
    expect(record.signedAt).toBeInstanceOf(Date);
    expect(record.unsignedPdfSha256).toBe(proposal.pdf.sha256);
    expect(record.signedPdfSha256).toBe(proposal.signedPdf.sha256);
    expect(record.signedPdfSha256).not.toBe(record.unsignedPdfSha256);

    expect((await rep.agent.get(`/api/quotations/${quotation}`)).body.quotation.status).toBe('signed');
    expect((await rep.agent.get(`/api/deals/${deal.id}`)).body.deal.stage).toBe('Won');
  });

  it('serves the signed PDF to the client and to the rep, but not to other reps', async () => {
    const { token, proposalId } = await sentProposal();
    await sign(token).expect(200);

    const publicPdf = await request(app).get(`/api/sign/${token}/pdf?signed=true`).buffer(true).parse(binary);
    expect(publicPdf.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(sha256(publicPdf.body)).toBe((await Proposal.findById(proposalId)).signedPdf.sha256);

    expect((await rep.agent.get(`/api/proposals/${proposalId}/pdf?signed=true`)).status).toBe(200);
    expect((await otherRep.agent.get(`/api/proposals/${proposalId}/pdf?signed=true`)).status).toBe(404);
  });

  it('shows a confirmation when the link is opened again, and refuses a second signature', async () => {
    const { token } = await sentProposal();
    await sign(token).expect(200);
    const view = await request(app).get(`/api/sign/${token}`);
    expect(view.status).toBe(200);
    expect(view.body.status).toBe('signed');
    expect(view.body.signature.signerName).toBe('Bilal Ahmed');
    expect((await sign(token, { signerName: 'Someone Else' })).status).toBe(409);
    expect(await Signature.countDocuments()).toBe(1);
  });

  it('lets only one of two simultaneous requests succeed', async () => {
    const { token } = await sentProposal();
    const [a, b] = await Promise.all([sign(token), sign(token)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await Signature.countDocuments()).toBe(1);
  });

  it('locks the won deal against edits', async () => {
    const { token } = await sentProposal();
    await sign(token).expect(200);
    expect((await rep.agent.patch(`/api/deals/${deal.id}`).send({ title: 'Changed' })).status).toBe(409);
  });
});

describe('validation', () => {
  it.each([
    ['no consent', { consent: false }],
    ['missing consent', { consent: undefined }],
    ['short name', { signerName: 'A' }],
    ['no signature', { signature: '' }],
    ['not a data URL', { signature: 'hello' }],
    ['a JPEG', { signature: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' }],
    ['a fake PNG', { signature: `data:image/png;base64,${Buffer.from('not really a png at all, just text').toString('base64')}` }],
    ['an image that is too small', { signature: makePngDataUrl(10, 10) }],
    ['an image that is too large', { signature: makePngDataUrl(3000, 20) }],
    ['an unknown field', { extra: 'x' }],
  ])('rejects %s', async (_label, overrides) => {
    const { token, proposalId } = await sentProposal();
    expect((await sign(token, overrides)).status).toBe(400);
    expect((await Proposal.findById(proposalId)).status).toBe('active');
    expect(await Signature.countDocuments()).toBe(0);
  });

  it('rejects an oversized request body', async () => {
    const { token } = await sentProposal();
    const res = await sign(token, { signature: `data:image/png;base64,${'A'.repeat(450_000)}` });
    expect(res.status).toBe(413);
  });
});

describe('links that no longer work', () => {
  it('rejects an expired link', async () => {
    const { token, proposalId } = await sentProposal();
    await Proposal.updateOne({ _id: proposalId }, { expiresAt: new Date(Date.now() - 1000) });
    expect((await request(app).get(`/api/sign/${token}`)).status).toBe(410);
    expect((await sign(token)).status).toBe(410);
  });

  it('rejects a revoked link, and a fresh link works', async () => {
    const { token, proposalId, quotation } = await sentProposal();
    await rep.agent.post(`/api/proposals/${proposalId}/revoke`).expect(200);
    expect((await request(app).get(`/api/sign/${token}`)).status).toBe(410);
    expect((await sign(token)).status).toBe(410);

    const fresh = await rep.agent.post('/api/proposals').send({ quotation }).expect(201);
    const freshToken = fresh.body.link.split('/sign/')[1];
    expect((await request(app).get(`/api/sign/${freshToken}`)).status).toBe(200);
  });

  it('rejects signing once the deal has been marked Lost', async () => {
    const { token } = await sentProposal();
    await rep.agent.patch(`/api/deals/${deal.id}/stage`).send({ stage: 'Lost', lostReason: 'Went elsewhere' }).expect(200);
    expect((await request(app).get(`/api/sign/${token}`)).status).toBe(410);
    expect((await sign(token)).status).toBe(410);
    expect(await Signature.countDocuments()).toBe(0);
  });
});