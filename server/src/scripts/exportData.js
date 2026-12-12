// Read-only safety copy: saves every collection as JSON and prints a summary of users and deals.
// It never writes to the database. Run with: npm run backup:data
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../config/db.js';

await connectDb();
const db = mongoose.connection.db;

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dir = path.resolve('backups', stamp);
await fs.mkdir(dir, { recursive: true, mode: 0o700 });

const data = {};
console.log(`Saving to ${dir}\n`);
for (const { name } of await db.listCollections().toArray()) {
  if (name.startsWith('system.')) continue;
  const docs = await db.collection(name).find({}).toArray();
  data[name] = docs;
  await fs.writeFile(path.join(dir, `${name}.json`), JSON.stringify(docs, null, 2), { mode: 0o600 });
  console.log(`  saved ${name.padEnd(14)} ${docs.length} documents`);
}

const count = (items, keyOf) =>
  items.reduce((acc, item) => {
    const key = keyOf(item) ?? '(none)';
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

const users = data.users ?? [];
const deals = data.deals ?? [];
const nameById = new Map(users.map((u) => [String(u._id), u.name]));

console.log('\n=== USERS (names and roles only, no emails) ===');
users.forEach((u) => {
  const state = u.isActive === false ? 'DISABLED' : 'active';
  console.log(`  ${String(u.role).padEnd(14)} ${state.padEnd(9)} ${u.name}`);
});

console.log('\n=== DEALS ===');
console.log('  total:', deals.length);
console.log('  by pipeline stage:', count(deals, (d) => d.stage));
console.log('  by owner:', count(deals, (d) => nameById.get(String(d.owner)) ?? 'unknown owner'));

console.log('\n=== OTHER RECORDS ===');
console.log('  quotations by status:', count(data.quotations ?? [], (q) => q.status));
console.log('  proposals by status: ', count(data.proposals ?? [], (p) => p.status));
console.log('  signatures:          ', (data.signatures ?? []).length);

console.log('\nThese files contain password hashes. Keep them on this computer; never commit or share them.');
await disconnectDb();