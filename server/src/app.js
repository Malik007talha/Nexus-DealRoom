import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/error.js';
import { apiLimiter } from './middleware/rateLimit.js';
import routes from './routes/index.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Only trust X-Forwarded-For when told how many proxies are in front. Trusting it blindly
  // would let any client forge the IP address recorded in the signature audit trail.
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);

  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  // The signing endpoint receives a drawn signature (a PNG), so it gets a larger body limit.
  // Registered first: once a body is parsed, the stricter global parser below skips it.
  app.use('/api/sign', express.json({ limit: '400kb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/api', apiLimiter, routes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}