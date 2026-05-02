import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  createCourtSchema,
  updateCourtSchema,
  courtStatusSchema,
  scheduleQuerySchema,
  maintenanceSchema,
} from './court.validation.js';
import * as ctrl from './court.controller.js';

export const courtRoutes = Router({ mergeParams: true });

const idParam = { params: z.object({ id: z.string().uuid() }) };

// Public
courtRoutes.get('/', ctrl.listCourts);
courtRoutes.get(
  '/:id/schedule',
  validate({ ...idParam, query: scheduleQuerySchema }),
  ctrl.getSchedule,
);

// Owner only
courtRoutes.post(
  '/',
  authenticate,
  authorize('OWNER'),
  validate({ body: createCourtSchema }),
  ctrl.createCourt,
);
courtRoutes.patch(
  '/:id',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: updateCourtSchema }),
  ctrl.updateCourt,
);
courtRoutes.patch(
  '/:id/status',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: courtStatusSchema }),
  ctrl.updateCourtStatus,
);
courtRoutes.patch(
  '/:id/maintenance',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: maintenanceSchema }),
  ctrl.manageMaintenance,
);
