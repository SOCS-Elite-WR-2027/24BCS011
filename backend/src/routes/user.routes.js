import { Router } from 'express';

import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  registerDeviceSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.use(authenticate);

router.get('/me', authController.getCurrentUser);
router.patch(
  '/me',
  validate({ body: updateProfileSchema }),
  authController.updateProfile,
);
router.post(
  '/me/devices',
  validate({ body: registerDeviceSchema }),
  authController.registerDevice,
);
router.delete('/me/devices/:deviceId', authController.removeDevice);

export default router;
