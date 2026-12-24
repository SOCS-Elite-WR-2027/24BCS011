import { Router } from 'express';

import * as inspectionController from '../controllers/inspection.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { uploadRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadSingleImage } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  analyzeInspectionSchema,
  overrideInspectionSchema,
  uploadSignatureSchema,
} from '../validators/telemetry.validator.js';
import { idParamSchema } from '../validators/vehicle.validator.js';

const router = Router();

router.use(authenticate);

// Direct signed upload flow (recommended for Flutter mobile)
router.post(
  '/upload-signature',
  uploadRateLimiter,
  validate({ body: uploadSignatureSchema }),
  inspectionController.getUploadSignature,
);
router.post(
  '/analyze',
  uploadRateLimiter,
  validate({ body: analyzeInspectionSchema }),
  inspectionController.analyzeInspection,
);

// Backend-mediated multipart upload (magic-byte validated)
router.post(
  '/upload',
  uploadRateLimiter,
  ...uploadSingleImage,
  inspectionController.uploadMultipartInspection,
);

router.get(
  '/:id',
  validate({ params: idParamSchema }),
  inspectionController.getInspection,
);
router.patch(
  '/:id/override',
  validate({ params: idParamSchema, body: overrideInspectionSchema }),
  inspectionController.overrideInspection,
);
router.delete(
  '/:id',
  validate({ params: idParamSchema }),
  inspectionController.deleteInspection,
);

export default router;
