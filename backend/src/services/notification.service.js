import { getFirebaseMessaging } from '../config/firebase.js';
import { User } from '../models/user.model.js';
import { logger } from '../utils/logger.js';

/**
 * Sends FCM push notifications to a user's registered devices and automatically
 * prunes invalid/unregistered tokens. Falls back to structured logging if
 * Firebase credentials are not configured locally.
 */
export async function sendPushToUser(
  userId,
  { title, body, data = {}, priority = 'normal' },
) {
  const user = await User.findById(userId).select('preferences fcmDevices').lean();
  if (!user || user.preferences?.pushEnabled === false) {
    return { sent: 0, skipped: true };
  }

  const devices = user.fcmDevices ?? [];
  if (devices.length === 0) {
    return { sent: 0, skipped: true };
  }

  const messaging = getFirebaseMessaging();
  const stringData = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, String(v)]),
  );

  if (!messaging) {
    logger.info(
      { userId, title, body, priority, deviceCount: devices.length },
      '[FCM-DRY-RUN] Push notification logged',
    );
    return { sent: devices.length, dryRun: true };
  }

  const tokens = devices.map((d) => d.token);
  const response = await messaging.sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: stringData,
    android: { priority: priority === 'high' ? 'high' : 'normal' },
  });

  const invalidTokens = [];
  response.responses.forEach((resp, idx) => {
    const code = resp.error?.code;
    if (
      !resp.success &&
      (code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token')
    ) {
      invalidTokens.push(tokens[idx]);
    }
  });

  if (invalidTokens.length > 0) {
    await User.updateOne(
      { _id: userId },
      { $pull: { fcmDevices: { token: { $in: invalidTokens } } } },
    );
  }

  return { sent: response.successCount, failed: response.failureCount };
}
