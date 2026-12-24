import cron from 'node-cron';

import { Reminder } from '../models/reminder.model.js';
import { Tyre } from '../models/tyre.model.js';
import { Vehicle } from '../models/vehicle.model.js';
import { upsertAlert } from '../services/alert.service.js';
import { logger } from '../utils/logger.js';

/**
 * Evaluates overdue rotations, alignments, and tyre aging across active vehicles.
 */
export async function runReminderSweep() {
  const now = new Date();
  const vehicles = await Vehicle.find({ isArchived: false }).lean();

  for (const vehicle of vehicles) {
    const tyres = await Tyre.find({
      vehicleId: vehicle._id,
      status: 'active',
    }).lean();

    for (const tyre of tyres) {
      if (tyre.position === 'SPARE') continue;

      // Rotation interval check
      const kmSinceRotation = (vehicle.odometerKm || 0) - (tyre.lastRotatedKm || 0);
      if (kmSinceRotation >= (vehicle.rotationIntervalKm || 10000)) {
        await upsertAlert({
          userId: vehicle.userId,
          vehicleId: vehicle._id,
          tyreId: tyre._id,
          source: 'maintenance',
          code: 'ROTATION_DUE',
          severity: 'warning',
          title: `Rotation due for ${vehicle.name}`,
          message: `${kmSinceRotation.toLocaleString()} km since last tyre rotation.`,
          dedupKey: `vehicle:${vehicle._id}:ROTATION_DUE`,
        });

        await Reminder.findOneAndUpdate(
          { vehicleId: vehicle._id, type: 'rotation' },
          {
            userId: vehicle.userId,
            title: `Rotate tyres on ${vehicle.name}`,
            dueOdometerKm: (tyre.lastRotatedKm || 0) + (vehicle.rotationIntervalKm || 10000),
            status: 'overdue',
          },
          { upsert: true },
        );
      }

      // Tyre age check (>= 5 years)
      if (tyre.manufacturedAt) {
        const ageYears =
          (now.getTime() - new Date(tyre.manufacturedAt).getTime()) /
          (1000 * 60 * 60 * 24 * 365.25);
        if (ageYears >= 5) {
          await upsertAlert({
            userId: vehicle.userId,
            vehicleId: vehicle._id,
            tyreId: tyre._id,
            source: 'age',
            code: 'TYRE_AGE_WARNING',
            severity: ageYears >= 6 ? 'critical' : 'warning',
            title: `${tyre.position} tyre is ${Math.floor(ageYears)} years old`,
            message: 'Rubber degrades over time regardless of tread depth. Inspect professionally.',
            dedupKey: `tyre:${tyre._id}:AGE_WARNING`,
          });
        }
      }
    }
  }
}

export function startReminderScheduler() {
  // Runs daily at 09:00 server time
  const task = cron.schedule('0 9 * * *', async () => {
    try {
      logger.info('Starting scheduled tyre reminder sweep');
      await runReminderSweep();
      logger.info('Completed scheduled tyre reminder sweep');
    } catch (err) {
      logger.error({ err }, 'Reminder sweep failed');
    }
  });
  logger.info('Reminder scheduler registered (daily 09:00)');
  return task;
}
