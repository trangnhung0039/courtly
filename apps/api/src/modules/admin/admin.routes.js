import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { approvalActionSchema } from '@courtly/shared/validation';
import * as ctrl from './admin.controller.js';

const customerLockSchema = z.object({
  action: z.enum(['lock', 'unlock']),
  reason: z.string().min(1).optional(),
}).refine(
  (d) => d.action !== 'lock' || (d.reason && d.reason.length > 0),
  { message: 'Vui lòng nhập lý do khóa tài khoản', path: ['reason'] },
);

export const adminRoutes = Router();

adminRoutes.use(authenticate);
adminRoutes.use(authorize('ADMIN'));

adminRoutes.get('/dashboard', ctrl.getDashboard);

adminRoutes.get('/approvals/owners', ctrl.listOwnerVerifications);
adminRoutes.get('/approvals/owners/:id', ctrl.getOwnerVerification);
adminRoutes.post(
  '/approvals/owners/:id',
  validate({ body: approvalActionSchema }),
  ctrl.reviewOwnerVerification,
);

adminRoutes.get('/approvals/branches', ctrl.listBranches);
adminRoutes.get('/approvals/branches/:id', ctrl.getBranch);
adminRoutes.post(
  '/approvals/branches/:id',
  validate({ body: approvalActionSchema }),
  ctrl.reviewBranch,
);

adminRoutes.get('/approvals/bank-accounts', ctrl.listBankAccounts);
adminRoutes.get('/approvals/bank-accounts/:id', ctrl.getBankAccount);
adminRoutes.post(
  '/approvals/bank-accounts/:id',
  validate({ body: approvalActionSchema }),
  ctrl.reviewBankAccount,
);
adminRoutes.get('/finance/withdrawals', ctrl.listOwnerWithdrawals);
adminRoutes.get('/finance/withdrawals/:id', ctrl.getOwnerWithdrawal);
adminRoutes.post(
  '/finance/withdrawals/:id',
  validate({ body: approvalActionSchema }),
  ctrl.reviewOwnerWithdrawal,
);

adminRoutes.get('/customers', ctrl.listCustomers);
adminRoutes.get('/customers/:id', ctrl.getCustomer);
adminRoutes.patch(
  '/customers/:id/lock',
  validate({ body: customerLockSchema }),
  ctrl.lockCustomer,
);

adminRoutes.get('/owners', ctrl.listOwners);
adminRoutes.get('/owners/:id', ctrl.getOwner);
