import { v2 as cloudinary } from 'cloudinary';

import { env } from './env.js';
import { logger } from '../utils/logger.js';

if (env.cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  logger.info('Cloudinary SDK initialized');
} else if (!env.isTest) {
  logger.warn(
    'Cloudinary credentials not configured; image uploads will return 503 until configured.',
  );
}

export { cloudinary };
