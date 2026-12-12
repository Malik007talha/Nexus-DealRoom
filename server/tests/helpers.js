import bcrypt from 'bcryptjs';
import request from 'supertest';
import zlib from 'node:zlib';
import { User } from '../src/models/User.js';

const PASSWORD = 'Passw0rdOK';
let counter = 0;

/** Creates a user with the given role and returns a supertest agent that is signed in as them. */
export async function signedIn(app, role, name = 'Test User') {
  counter += 1;
  const email = `user${counter}@example.com`;
  const user = await User.create({ name, email, role, passwordHash: await bcrypt.hash(PASSWORD, 4) });
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
  return { agent, user };
}

export const sampleDeal = (overrides = {}) => ({
  title: 'Website redesign',
  client: { name: 'Bilal Ahmed', company: 'Orbit Tech', email: 'bilal@orbit.example' },
  value: 250000,
  ...overrides,
});

function crc32(buf) {
  let crc = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Builds a real, valid PNG (black horizontal lines on transparent) as a data URL, for signing tests. */
export function makePngDataUrl(width = 300, height = 100) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA, no interlace

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    if (y % 10 !== 0) continue;
    for (let x = 0; x < width; x += 1) raw[y * stride + 1 + x * 4 + 3] = 255;
  }

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}