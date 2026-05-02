import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  customerRankingsQuerySchema,
  adjustPointsSchema,
  ownerRankingsQuerySchema,
  reportsQuerySchema,
  handleReportSchema,
  adminCourtsQuerySchema,
  adminReviewsQuerySchema,
  courtLockSchema,
  reviewHideSchema,
  incomeStatsQuerySchema,
  adminPaymentsQuerySchema,
} from './admin-manage.validation.js';
import * as ctrl from './admin-manage.controller.js';

export const adminManageRoutes = Router();

adminManageRoutes.use(authenticate);
adminManageRoutes.use(authorize('ADMIN'));

// ─── Rankings ──────────────────────────────────────────

adminManageRoutes.get(
  '/rankings/customers',
  validate({ query: customerRankingsQuerySchema }),
  ctrl.getCustomerRankings,
);

adminManageRoutes.patch(
  '/rankings/customers/:userId/adjust',
  validate({ body: adjustPointsSchema }),
  ctrl.adjustCustomerPoints,
);

adminManageRoutes.get(
  '/rankings/owners',
  validate({ query: ownerRankingsQuerySchema }),
  ctrl.getOwnerRankings,
);

// ─── Reports ───────────────────────────────────────────

adminManageRoutes.get(
  '/reports',
  validate({ query: reportsQuerySchema }),
  ctrl.listReports,
);

adminManageRoutes.patch(
  '/reports/:id',
  validate({ body: handleReportSchema }),
  ctrl.handleReport,
);

// ─── Courts ────────────────────────────────────────────

adminManageRoutes.get(
  '/courts',
  validate({ query: adminCourtsQuerySchema }),
  ctrl.listCourtsAdmin,
);

adminManageRoutes.patch(
  '/courts/:id/lock',
  validate({ body: courtLockSchema }),
  ctrl.toggleCourtLock,
);

// ─── Reviews ───────────────────────────────────────────

adminManageRoutes.get(
  '/reviews',
  validate({ query: adminReviewsQuerySchema }),
  ctrl.listReviewsAdmin,
);

adminManageRoutes.patch(
  '/reviews/:id/hide',
  validate({ body: reviewHideSchema }),
  ctrl.toggleReviewHidden,
);

// ─── Income Stats ──────────────────────────────────────

adminManageRoutes.get(
  '/income-stats',
  validate({ query: incomeStatsQuerySchema }),
  ctrl.getIncomeStats,
);

// ─── Payments ──────────────────────────────────────────

adminManageRoutes.get(
  '/payments',
  validate({ query: adminPaymentsQuerySchema }),
  ctrl.listPaymentsAdmin,
);

adminManageRoutes.post(
  '/payments/:id/approve',
  ctrl.approvePaymentAdmin,
);

adminManageRoutes.post(
  '/payments/:id/cancel',
  ctrl.cancelPaymentAdmin,
);


