import bcrypt from 'bcryptjs';
import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/index.js';
import { User } from '../models/User.js';

const { SEED_MANAGER_NAME, SEED_MANAGER_EMAIL, SEED_MANAGER_PASSWORD } = process.env;

if (!SEED_MANAGER_EMAIL || !SEED_MANAGER_PASSWORD) {
  console.error('Set SEED_MANAGER_EMAIL and SEED_MANAGER_PASSWORD in .env first.');
  process.exit(1);
}

await connectDb();
const email = SEED_MANAGER_EMAIL.trim().toLowerCase();
const passwordHash = await bcrypt.hash(SEED_MANAGER_PASSWORD, env.BCRYPT_ROUNDS);

const existing = await User.findOne({ email });
if (existing) {
  existing.role = ROLES.SALES_MANAGER;
  existing.passwordHash = passwordHash;
  await existing.save();
  console.log(`Updated ${email} to Sales Manager.`);
} else {
  await User.create({
    name: SEED_MANAGER_NAME || 'Sales Manager',
    email,
    passwordHash,
    role: ROLES.SALES_MANAGER,
  });
  console.log(`Created Sales Manager ${email}.`);
}
await disconnectDb();
