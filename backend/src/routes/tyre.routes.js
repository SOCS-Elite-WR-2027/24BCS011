import { Router } from 'express';

import * as inspectionController from '../controllers/inspection.controller.js';
import * as pressureController from '../controllers/pressure.controller.js';
import * as tyreController from '../controllers/tyre.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createPressureLogSchema } from '../validators/telemetry.validator.js';
import {
  retireTyreSchema,
  tyreIdParamSchema,
  updateTyreSchema,
} from '../validators/vehicle.validator.js';

const router = Router();

router.use(authenticate);

router.get(
  '/:tyreId',
  validate({ params: tyreIdParamSchema }),
  tyreController.getTyre,
);
router.patch(
  '/:tyreId',
  validate({ params: tyreIdParamSchema, body: updateTyreSchema }),
  tyreController.updateTyre,
);
router.post(
  '/:tyreId/retire',
  validate({ params: tyreIdParamSchema, body: retireTyreSchema }),
  tyreController.retireTyre,
);

router.post(
  '/:tyreId/pressure-logs',
  validate({ params: tyreIdParamSchema, body: createPressureLogSchema }),
  pressureController.logPressure,
);
router.get(
  '/:tyreId/pressure-logs',
  validate({ params: tyreIdParamSchema }),
  pressureController.listPressureLogs,
);
router.get(
  '/:tyreId/inspections',
  validate({ params: tyreIdParamSchema }),
  inspectionController.listTyreInspections,
);

export default router;
