// Creates the first admin account from SEED_ADMIN_* in .env. Run with: npm run seed:admin
// Safe to repeat: it does nothing if an admin already exists, and it never changes another account.
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { APPROVAL_STATUS, ROLES } from '../constants/index.js';
import { User } from '../models/User.js';

const input = z
  .object({
    SEED_ADMIN_NAME: z.string().trim().min(2).max(80).default('Administrator'),
    SEED_ADMIN_EMAIL: z.string().trim().toLowerCase().email('SEED_ADMIN_EMAIL must be a valid email'),
    SEED_ADMIN_PASSWORD: z
      .string()
      .min(12, 'SEED_ADMIN_PASSWORD must be at least 12 characters')
      .max(72, 'SEED_ADMIN_PASSWORD must be 72 characters or fewer')
      .regex(/[A-Za-z]/, 'SEED_ADMIN_PASSWORD needs at least one letter')
      .regex(/\d/, 'SEED_ADMIN_PASSWORD needs at least one number'),
  })
  .safeParse(process.env);

if (!input.success) {
  console.error('Cannot create the admin yet. Fix these lines in server/.env:');
  input.error.issues.forEach((i) => console.error(`  - ${i.message}`));
  process.exit(1);
}

const { SEED_ADMIN_NAME: name, SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: password } = input.data;

await connectDb();

if (await User.exists({ role: ROLES.ADMIN })) {
  console.log('An admin account already exists. Nothing was changed.');
  await disconnectDb();
  process.exit(0);
}

const taken = await User.findOne({ email }).select('role');
if (taken) {
  console.error(`That email already belongs to a ${taken.role} account. Use a different SEED_ADMIN_EMAIL. Nothing was changed.`);
  await disconnectDb();
  process.exit(1);
}

await User.create({
  name,
  email,
  passwordHash: await bcrypt.hash(password, env.BCRYPT_ROUNDS),
  role: ROLES.ADMIN,
  approvalStatus: APPROVAL_STATUS.APPROVED,
});

console.log(`Created the admin account for ${email}.`);
console.log('Now delete the SEED_ADMIN_PASSWORD line from server/.env so the password is not left lying around.');
await disconnectDb();