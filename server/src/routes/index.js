import { Router } from 'express';
import authRoutes from './auth.routes.js';
import dealRoutes from './deal.routes.js';
import productRoutes from './product.routes.js';
import proposalRoutes from './proposal.routes.js';
import quotationRoutes from './quotation.routes.js';
import signingRoutes from './signing.routes.js';
import userRoutes from './user.routes.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok' }));
router.use('/auth', authRoutes);
router.use('/deals', dealRoutes);
router.use('/products', productRoutes);
router.use('/proposals', proposalRoutes);
router.use('/quotations', quotationRoutes);
router.use('/sign', signingRoutes);
router.use('/users', userRoutes);

export default router;