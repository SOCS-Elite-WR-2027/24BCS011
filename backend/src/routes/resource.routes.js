import { Router } from 'express';

import * as alertController from '../controllers/alert.controller.js';
import * as insightsController from '../controllers/insights.controller.js';
import * as maintenanceController from '../controllers/maintenance.controller.js';
import * as pressureController from '../controllers/pressure.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  snoozeReminderSchema,
  updateMaintenanceSchema,
} from '../validators/telemetry.validator.js';
import { idParamSchema } from '../validators/vehicle.validator.js';

export const pressureRouter = Router()
  .use(authenticate)
  .delete(
    '/:id',
    validate({ params: idParamSchema }),
    pressureController.deletePressureLog,
  );

export const maintenanceRouter = Router()
  .use(authenticate)
  .patch(
    '/:id',
    validate({ params: idParamSchema, body: updateMaintenanceSchema }),
    maintenanceController.updateMaintenance,
  )
  .delete(
    '/:id',
    validate({ params: idParamSchema }),
    maintenanceController.deleteMaintenance,
  );

export const alertRouter = Router()
  .use(authenticate)
  .get('/', alertController.listAlerts)
  .patch('/:id/read', validate({ params: idParamSchema }), alertController.markRead)
  .patch(
    '/:id/dismiss',
    validate({ params: idParamSchema }),
    alertController.dismiss,
  );

export const reminderRouter = Router()
  .use(authenticate)
  .get('/', alertController.listReminders)
  .patch(
    '/:id/snooze',
    validate({ params: idParamSchema, body: snoozeReminderSchema }),
    alertController.snoozeReminder,
  );

export const adminRouter = Router()
  .use(authenticate, authorize('admin'))
  .get('/stats', insightsController.getAdminStats);
