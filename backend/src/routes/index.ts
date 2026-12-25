import { Router } from 'express';
import authRoutes from './auth.routes.js';
import productRoutes from './product.routes.js';
import cartRoutes from './cart.routes.js';
import orderRoutes from './order.routes.js';
import pcBuilderRoutes from './pc-builder.routes.js';
import walletRoutes from './wallet.routes.js';
import adminRoutes from './admin.routes.js';
import resellerRoutes from './reseller.routes.js';
import contentRoutes from './content.routes.js';
import securityRoutes from './security.routes.js';
import specificationRoutes from './specification.routes.js';
import currencyRoutes from './currency.routes.js';
import vatRoutes from './vat.routes.js';
import warrantyRoutes from './warranty.routes.js';
import quoteRoutes from './quote.routes.js';
import paymentRoutes from './payment.routes.js';
import uploadRoutes from './upload.routes.js';
import chatRoutes from './chat.routes.js';
import { authenticate } from '../middleware/auth.js';
import { adminController } from '../controllers/admin.controller.js';
import { mongoDb } from '../config/mongodb.js';
import { ENV } from '../config/env.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/upload', uploadRoutes);
router.use('/pc-builder', pcBuilderRoutes);
router.use('/wallet', walletRoutes);
router.use('/admin', adminRoutes);
router.use('/reseller', resellerRoutes);
router.use('/content', contentRoutes);
router.use('/security', securityRoutes);
router.use('/specifications', specificationRoutes);
router.use('/currencies', currencyRoutes);
router.use('/vat', vatRoutes);
router.use('/warranty', warrantyRoutes);
router.use('/quotes', quoteRoutes);
router.use('/admin/quotes', quoteRoutes);
router.use('/chat', chatRoutes);

// Global authenticated presence heartbeat (for Resellers, Editors, Admins)
router.post('/presence/heartbeat', authenticate, (req, res, next) => adminController.recordHeartbeat(req, res).catch(next));

// Health check endpoint
router.get('/health', async (_req, res) => {
  const mongoStatus = await mongoDb.getStatus();
  const healthy = mongoStatus.connected || ENV.NODE_ENV !== 'production';
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'degraded',
    platform: 'Enterprise Computer & Technology E-Commerce API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    env: {
      MONGODB_URI: ENV.MONGODB_URI ? 'configured' : 'MISSING',
      MONGODB_DB_NAME: ENV.MONGODB_DB_NAME || '(default: nextech_ecommerce)',
      ENABLE_MONGODB: ENV.ENABLE_MONGODB,
      NODE_ENV: ENV.NODE_ENV,
    },
    mongo: {
      connected: mongoStatus.connected,
      dbName: mongoStatus.dbName,
      lastError: mongoStatus.lastError,
    },
  });
});

export default router;
