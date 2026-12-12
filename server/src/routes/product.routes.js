import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as controller from '../controllers/product.controller.js';
import { authenticate, authorize, staffOnly } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/deal.validator.js';
import { createProductSchema, productListQuery, updateProductSchema } from '../validators/product.validator.js';

const router = Router();
router.use(authenticate, staffOnly);

router.get('/', validate(productListQuery, 'query'), controller.list);
// Pricing is a manager decision: reps pick from the catalogue but cannot change it.
router.post('/', authorize(ROLES.SALES_MANAGER), validate(createProductSchema), controller.create);
router.patch('/:id', authorize(ROLES.SALES_MANAGER), validate(idParam, 'params'), validate(updateProductSchema), controller.update);

export default router;
