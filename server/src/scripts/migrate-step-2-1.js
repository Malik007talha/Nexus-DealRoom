// Step 2.1 migration: gives every existing user an explicit approvalStatus of "approved".
// Additive and safe to repeat. It only prints what it would do unless you pass --apply.
//   npm run migrate:2-1               (dry run)
//   npm run migrate:2-1 -- --apply    (make the change)
import { connectDb, disconnectDb } from '../config/db.js';
import { APPROVAL_STATUS } from '../constants/index.js';
import { User } from '../models/User.js';

const apply = process.argv.includes('--apply');
await connectDb();

const filter = { approvalStatus: { $exists: false } };
const [total, missing] = await Promise.all([User.countDocuments(), User.countDocuments(filter)]);
console.log(`Users in the database: ${total}`);
console.log(`Users without an approvalStatus: ${missing}`);

if (missing === 0) {
  console.log('Nothing to migrate.');
} else if (!apply) {
  console.log('Dry run only. Nothing was changed. Run again with --apply to mark them as approved.');
} else {
  // timestamps: false keeps each user's "updated" date as it was.
  const result = await User.updateMany(filter, { $set: { approvalStatus: APPROVAL_STATUS.APPROVED } }, { timestamps: false });
  console.log(`Marked ${result.modifiedCount} users as approved.`);
}

await disconnectDb();