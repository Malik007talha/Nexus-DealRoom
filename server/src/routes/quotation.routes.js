import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as controller from '../controllers/quotation.controller.js';
import { authenticate, authorize, staffOnly } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/deal.validator.js';
import {
  approveSchema,
  createQuotationSchema,
  previewSchema,
  quotationListQuery,
  rejectSchema,
  updateQuotationSchema,
} from '../validators/quotation.validator.js';

const router = Router();
router.use(authenticate, staffOnly);

const id = validate(idParam, 'params');
const manager = authorize(ROLES.SALES_MANAGER);

router.get('/', validate(quotationListQuery, 'query'), controller.list);
router.post('/preview', validate(previewSchema), controller.preview);
router.post('/', validate(createQuotationSchema), controller.create);
router.get('/:id', id, controller.get);
router.patch('/:id', id, validate(updateQuotationSchema), controller.update);
router.delete('/:id', id, controller.remove);
router.post('/:id/submit', id, controller.submit);
router.post('/:id/revise', id, controller.revise);
router.post('/:id/approve', manager, id, validate(approveSchema), controller.approve);
router.post('/:id/reject', manager, id, validate(rejectSchema), controller.reject);

export default router;
