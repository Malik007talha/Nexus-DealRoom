import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as controller from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();
router.get('/reps', authenticate, authorize(ROLES.SALES_MANAGER), controller.listReps);

export default router;
