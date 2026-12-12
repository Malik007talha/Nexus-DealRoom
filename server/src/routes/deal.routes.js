import { Router } from 'express';
import * as controller from '../controllers/deal.controller.js';
import { authenticate, staffOnly } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createDealSchema,
  idParam,
  listQuerySchema,
  stageSchema,
  updateDealSchema,
} from '../validators/deal.validator.js';

const router = Router();
router.use(authenticate, staffOnly);

// Fixed paths first so "summary" and "pipeline" are not read as ids.
router.get('/', validate(listQuerySchema, 'query'), controller.list);
router.get('/summary', controller.summary);
router.get('/pipeline', controller.pipeline);
router.post('/', validate(createDealSchema), controller.create);
router.get('/:id', validate(idParam, 'params'), controller.get);
router.patch('/:id', validate(idParam, 'params'), validate(updateDealSchema), controller.update);
router.patch('/:id/stage', validate(idParam, 'params'), validate(stageSchema), controller.changeStage);

export default router;
