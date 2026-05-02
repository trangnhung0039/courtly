import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { createReportSchema } from './report.validation.js';
import * as ctrl from './report.controller.js';

export const reportRoutes = Router();

reportRoutes.use(authenticate);
reportRoutes.use(authorize('CUSTOMER'));

reportRoutes.post(
  '/',
  validate({ body: createReportSchema }),
  ctrl.createReport,
);
