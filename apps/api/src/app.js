import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { createServer } from 'node:http';
import { initSocket } from './socket/index.js';
import { env } from './config/env.js';
import { connectRedis } from './lib/redis.js';
import { errorHandler } from './middleware/error-handler.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { userRoutes } from './modules/user/user.routes.js';
import { branchRoutes } from './modules/branch/branch.routes.js';
import { bookingRoutes } from './modules/booking/booking.routes.js';
import { paymentRoutes } from './modules/payment/payment.routes.js';
import { reviewRoutes } from './modules/review/review.routes.js';
import { loyaltyRoutes } from './modules/loyalty/loyalty.routes.js';
import { ownerRoutes } from './modules/owner/owner.routes.js';
import { ownerFinanceRoutes } from './modules/owner/owner-finance.routes.js';
import { ownerTierRoutes } from './modules/owner/owner-tier.routes.js';
import { notificationRoutes } from './modules/notification/notification.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { adminConfigRoutes } from './modules/admin/admin-config.routes.js';
import { adminManageRoutes } from './modules/admin/admin-manage.routes.js';
import { reportRoutes } from './modules/report/report.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';

/** @param {any} _req @param {{ json: (body: unknown) => void }} res */
function healthCheckHandler(_req, res) {
  res.json({ status: 'ok', uptime: process.uptime() });
}

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({
    origin: [env.WEB_URL, env.OWNER_URL, env.ADMIN_URL],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Courtly-Client'],
  }));
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', healthCheckHandler);

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/branches', branchRoutes);
  app.use('/api/v1/bookings', bookingRoutes);
  app.use('/api/v1/payments', paymentRoutes);
  app.use('/api/v1/reviews', reviewRoutes);
  app.use('/api/v1/loyalty', loyaltyRoutes);
  app.use('/api/v1/owner', ownerRoutes);
  app.use('/api/v1/owner/finance', ownerFinanceRoutes);
  app.use('/api/v1/owner', ownerTierRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/admin', adminConfigRoutes);
  app.use('/api/v1/admin', adminManageRoutes);
  app.use('/api/v1/reports', reportRoutes);
  app.use('/api/v1/upload', uploadRoutes);

  app.use(errorHandler);

  return app;
}

const isMainModule = process.argv[1]?.endsWith('app.js');

if (isMainModule) {
  const app = createApp();
  const server = createServer(app);

  initSocket(server);

  await connectRedis();

  server.listen(env.PORT, () => {
    console.log(`API running on port ${env.PORT}`);
  });
}
