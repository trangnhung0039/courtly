import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { verificationSubmissionSchema } from '@courtly/shared/validation';
import { bankAccountSchema } from './owner.validation.js';
import * as ctrl from './owner.controller.js';

export const ownerRoutes = Router();

ownerRoutes.use(authenticate);
ownerRoutes.use(authorize('OWNER'));

ownerRoutes.post(
  '/verification',
  validate({ body: verificationSubmissionSchema }),
  ctrl.submitVerification,
);

ownerRoutes.get('/verification', ctrl.getVerification);
ownerRoutes.get('/verification/status', ctrl.getVerificationStatus);
ownerRoutes.post('/verification/verify-phone', ctrl.verifyPhone);

ownerRoutes.put(
  '/verification',
  validate({ body: verificationSubmissionSchema }),
  ctrl.updateVerification,
);

ownerRoutes.get('/finance/bank-account', ctrl.getBankAccount);

ownerRoutes.post(
  '/finance/bank-account',
  validate({ body: bankAccountSchema }),
  ctrl.upsertBankAccount,
);
