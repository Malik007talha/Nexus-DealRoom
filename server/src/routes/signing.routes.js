import { Router } from 'express';
import * as controller from '../controllers/signing.controller.js';
import { publicLimiter, signLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { publicPdfQuery, signSchema } from '../validators/signing.validator.js';

/** Public: no login. The secret token in the URL is the only credential. */
const router = Router();

// Never let a browser or proxy keep a copy of a proposal page.
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/:token', publicLimiter, controller.view);
router.get('/:token/pdf', publicLimiter, validate(publicPdfQuery, 'query'), controller.pdf);
router.post('/:token', signLimiter, validate(signSchema), controller.sign);

export default router;