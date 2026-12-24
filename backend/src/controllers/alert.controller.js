import * as alertService from '../services/alert.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listAlerts = asyncHandler(async (req, res) => {
  const { items, meta } = await alertService.listAlerts(req.user.id, req.query);
  sendSuccess(res, items, { meta });
});

export const markRead = asyncHandler(async (req, res) => {
  const alert = await alertService.markAlertRead(req.user.id, req.params.id);
  sendSuccess(res, alert);
});

export const dismiss = asyncHandler(async (req, res) => {
  const alert = await alertService.dismissAlert(req.user.id, req.params.id);
  sendSuccess(res, alert);
});

export const listReminders = asyncHandler(async (req, res) => {
  const reminders = await alertService.listReminders(req.user.id, req.query);
  sendSuccess(res, reminders);
});

export const snoozeReminder = asyncHandler(async (req, res) => {
  const reminder = await alertService.snoozeReminder(
    req.user.id,
    req.params.id,
    req.body.days,
  );
  sendSuccess(res, reminder, { message: 'Reminder snoozed.' });
});
