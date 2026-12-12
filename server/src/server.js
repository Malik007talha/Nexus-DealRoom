import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';

await connectDb();
createApp().listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
