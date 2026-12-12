import { Router } from 'express';
import * as controller from '../controllers/proposal.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/deal.validator.js';
import { createProposalSchema, pdfQuery, proposalListQuery } from '../validators/proposal.validator.js';

const router = Router();
router.use(authenticate);

router.get('/', validate(proposalListQuery, 'query'), controller.list);
router.post('/', validate(createProposalSchema), controller.create);
router.post('/:id/revoke', validate(idParam, 'params'), controller.revoke);
router.get('/:id/signature', validate(idParam, 'params'), controller.audit);
router.get('/:id/pdf', validate(idParam, 'params'), validate(pdfQuery, 'query'), controller.pdf);

export default router;