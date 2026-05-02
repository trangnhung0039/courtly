import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import * as ctrl from './notification.controller.js';

export const notificationRoutes = Router();

notificationRoutes.use(authenticate);

notificationRoutes.get('/', ctrl.listNotifications);
notificationRoutes.get('/count', ctrl.getUnreadCount);
notificationRoutes.patch('/read-all', ctrl.markAllAsRead);
notificationRoutes.patch('/:id/read', ctrl.markAsRead);
