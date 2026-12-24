import { MaintenanceLog } from '../models/maintenanceLog.model.js';
import { Reminder } from '../models/reminder.model.js';
import { Tyre } from '../models/tyre.model.js';
import { Vehicle } from '../models/vehicle.model.js';
import { ApiError } from '../utils/apiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export async function listMaintenanceLogs(userId, vehicleId, query = {}) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, userId }).lean();
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const { page, limit, skip } = parsePagination(query);
  const filter = { vehicleId, userId };
  if (query.type) filter.type = query.type;

  const [items, total] = await Promise.all([
    MaintenanceLog.find(filter)
      .sort({ performedAt: -1 })
      .skip(skip)
      .limit(limit),
    MaintenanceLog.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function createMaintenanceLog(userId, vehicleId, payload) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, userId });
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const performedAt = payload.performedAt
    ? new Date(payload.performedAt)
    : new Date();

  const log = await MaintenanceLog.create({
    ...payload,
    userId,
    vehicleId,
    performedAt,
  });

  if (payload.odometerKm > vehicle.odometerKm) {
    vehicle.odometerKm = payload.odometerKm;
    await vehicle.save();
  }

  // Automatic position swap for rotation logs using two-phase update
  // to respect the unique partial index on active (vehicleId, position).
  if (payload.type === 'rotation') {
    if (payload.positionMap && Object.keys(payload.positionMap).length > 0) {
      const tyres = await Tyre.find({ vehicleId, status: 'active' });
      const byPosition = new Map(tyres.map((t) => [t.position, t]));

      for (const [from] of Object.entries(payload.positionMap)) {
        const tyre = byPosition.get(from);
        if (tyre) {
          tyre.position = null;
          await tyre.save();
        }
      }
      for (const [from, to] of Object.entries(payload.positionMap)) {
        const tyre = byPosition.get(from);
        if (tyre) {
          tyre.positionHistory.push({
            fromPosition: from,
            toPosition: to,
            odometerKm: payload.odometerKm,
            reason:
              from.startsWith('SPARE') || to.startsWith('SPARE')
                ? 'spare_swap'
                : 'rotation',
            changedAt: performedAt,
          });
          tyre.position = to;
          tyre.lastRotatedAt = performedAt;
          tyre.lastRotatedKm = payload.odometerKm;
          await tyre.save();
        }
      }
    } else {
      await Tyre.updateMany(
        { vehicleId, status: 'active' },
        {
          $set: {
            lastRotatedAt: performedAt,
            lastRotatedKm: payload.odometerKm,
          },
        },
      );
    }

    await Reminder.updateMany(
      { vehicleId, type: 'rotation', status: { $ne: 'completed' } },
      { $set: { status: 'completed' } },
    );
  }

  if (payload.type === 'alignment') {
    await Tyre.updateMany(
      { vehicleId, status: 'active' },
      {
        $set: {
          lastAlignedAt: performedAt,
          lastAlignedKm: payload.odometerKm,
        },
      },
    );
    await Reminder.updateMany(
      { vehicleId, type: 'alignment', status: { $ne: 'completed' } },
      { $set: { status: 'completed' } },
    );
  }

  return log;
}

export async function updateMaintenanceLog(userId, logId, payload) {
  const log = await MaintenanceLog.findOneAndUpdate(
    { _id: logId, userId },
    { $set: payload },
    { new: true, runValidators: true },
  );
  if (!log) throw ApiError.notFound('Maintenance log not found.');
  return log;
}

export async function deleteMaintenanceLog(userId, logId) {
  const deleted = await MaintenanceLog.findOneAndDelete({ _id: logId, userId });
  if (!deleted) throw ApiError.notFound('Maintenance log not found.');
  return { id: String(deleted._id), deleted: true };
}
