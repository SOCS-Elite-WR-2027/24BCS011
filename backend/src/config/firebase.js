import admin from 'firebase-admin';

import { env } from './env.js';
import { logger } from '../utils/logger.js';

let messagingInstance = null;

if (env.firebaseConfigured) {
  try {
    const app = admin.apps.length
      ? admin.app()
      : admin.initializeApp({
          credential: admin.credential.cert({
            projectId: env.FIREBASE_PROJECT_ID,
            clientEmail: env.FIREBASE_CLIENT_EMAIL,
            privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
          }),
        });
    messagingInstance = app.messaging();
    logger.info('Firebase Admin FCM initialized');
  } catch (err) {
    logger.error({ err }, 'Failed to initialize Firebase Admin SDK');
  }
} else if (!env.isTest) {
  logger.warn(
    'Firebase credentials not configured; push notifications will run in log-only mode.',
  );
}

export function getFirebaseMessaging() {
  return messagingInstance;
}
