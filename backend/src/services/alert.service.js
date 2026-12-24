import { Alert } from '../models/alert.model.js';
import { Reminder } from '../models/reminder.model.js';
import { ApiError } from '../utils/apiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { sendPushToUser } from './notification.service.js';

/**
 * Creates a deduplicated alert and dispatches FCM push if warning/critical.
 */
export async function upsertAlert({
  userId,
  vehicleId,
  tyreId = null,
  source,
  code,
  severity,
  title,
  message,
  dedupKey,
}) {
  const existing = await Alert.findOne({
    dedupKey,
    status: { $in: ['active', 'read'] },
  });

  if (existing) {
    existing.severity = severity;
    existing.title = title;
    existing.message = message;
    await existing.save();
    return existing;
  }

  const alert = await Alert.create({
    userId,
    vehicleId,
    tyreId,
    source,
    code,
    severity,
    title,
    message,
    dedupKey,
    status: 'active',
  });

  if (severity === 'critical' || severity === 'warning') {
    await sendPushToUser(userId, {
      title,
      body: message,
      priority: severity === 'critical' ? 'high' : 'normal',
      data: {
        alertId: alert._id,
        vehicleId,
        tyreId: tyreId || '',
        code,
      },
    });
    alert.pushSentAt = new Date();
    await alert.save();
  }

  return alert;
}

export async function resolveAlertsByDedupKey(dedupKey) {
  await Alert.updateMany(
    { dedupKey, status: { $in: ['active', 'read'] } },
    { $set: { status: 'resolved', resolvedAt: new Date() } },
  );
}

export async function listAlerts(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { userId };
  if (query.vehicleId) filter.vehicleId = query.vehicleId;
  if (query.severity) filter.severity = query.severity;
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Alert.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Alert.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function markAlertRead(userId, alertId) {
  const alert = await Alert.findOneAndUpdate(
    { _id: alertId, userId },
    { $set: { status: 'read' } },
    { new: true },
  );
  if (!alert) throw ApiError.notFound('Alert not found.');
  return alert;
}

export async function dismissAlert(userId, alertId) {
  const alert = await Alert.findOneAndUpdate(
    { _id: alertId, userId },
    { $set: { status: 'dismissed', resolvedAt: new Date() } },
    { new: true },
  );
  if (!alert) throw ApiError.notFound('Alert not found.');
  return alert;
}

export async function listReminders(userId, query = {}) {
  const filter = { userId };
  if (query.vehicleId) filter.vehicleId = query.vehicleId;
  if (query.status) filter.status = query.status;
  return Reminder.find(filter).sort({ dueDate: 1 });
}

export async function snoozeReminder(userId, reminderId, days = 7) {
  const snoozedUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const reminder = await Reminder.findOneAndUpdate(
    { _id: reminderId, userId },
    { $set: { status: 'snoozed', snoozedUntil } },
    { new: true },
  );
  if (!reminder) throw ApiError.notFound('Reminder not found.');
  return reminder;
}
