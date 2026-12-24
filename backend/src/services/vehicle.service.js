import { Alert } from '../models/alert.model.js';
import { Reminder } from '../models/reminder.model.js';
import { Tyre } from '../models/tyre.model.js';
import { Vehicle } from '../models/vehicle.model.js';
import { ApiError } from '../utils/apiError.js';
import {
  buildUserVehicleFolder,
  deleteImageAsset,
  uploadImageBuffer,
} from './cloudinary.service.js';

async function ensureUniquePlate(userId, plate, excludeVehicleId = null) {
  if (!plate) return;
  const normalized = plate.trim().toUpperCase();
  const filter = {
    userId,
    plate: normalized,
    isArchived: false,
    ...(excludeVehicleId ? { _id: { $ne: excludeVehicleId } } : {}),
  };
  const existing = await Vehicle.findOne(filter).lean();
  if (existing) {
    throw ApiError.conflict(
      `A vehicle with registration number '${normalized}' is already registered.`,
      'DUPLICATE_REGISTRATION_NUMBER',
    );
  }
}

/**
 * Computes live per-vehicle tyre health percentage and count of tyres requiring
 * attention from active tyres belonging strictly to that vehicle.
 */
export function computeVehicleTyreSummary(tyres = []) {
  let penalties = 0;
  let tyresNeedingAttention = 0;

  for (const tyre of tyres) {
    if (tyre.position === 'SPARE') continue;
    let needsAttention = false;

    if (tyre.currentTreadMm <= 1.6) {
      penalties += 30;
      needsAttention = true;
    } else if (tyre.currentTreadMm <= 3.0) {
      penalties += 12;
      needsAttention = true;
    }

    if (tyre.lastPressurePsi > 0 && tyre.targetPressurePsi > 0) {
      const diffPct =
        (Math.abs(tyre.lastPressurePsi - tyre.targetPressurePsi) /
          tyre.targetPressurePsi) *
        100;
      if (diffPct >= 20) {
        penalties += 25;
        needsAttention = true;
      } else if (diffPct >= 10) {
        penalties += 10;
        needsAttention = true;
      }
    }

    if (needsAttention) tyresNeedingAttention += 1;
  }

  return {
    healthScore: Math.max(0, 100 - penalties),
    activeTyreCount: tyres.length,
    tyresNeedingAttention,
  };
}

export async function listVehicles(userId) {
  const vehicles = await Vehicle.find({ userId, isArchived: false }).sort({
    isPrimary: -1,
    updatedAt: -1,
  });

  if (vehicles.length === 0) return [];

  const vehicleIds = vehicles.map((v) => v._id);
  const [allTyres, alertCounts] = await Promise.all([
    Tyre.find({ userId, vehicleId: { $in: vehicleIds }, status: 'active' }).lean(),
    Alert.aggregate([
      {
        $match: {
          userId: vehicles[0].userId,
          vehicleId: { $in: vehicleIds },
          status: { $in: ['active', 'read'] },
        },
      },
      { $group: { _id: '$vehicleId', count: { $sum: 1 } } },
    ]),
  ]);

  const tyresByVehicle = new Map();
  for (const tyre of allTyres) {
    const key = String(tyre.vehicleId);
    if (!tyresByVehicle.has(key)) tyresByVehicle.set(key, []);
    tyresByVehicle.get(key).push(tyre);
  }
  const alertsByVehicle = new Map(
    alertCounts.map((row) => [String(row._id), row.count]),
  );

  return vehicles.map((vehicle) => {
    const key = String(vehicle._id);
    const summary = computeVehicleTyreSummary(tyresByVehicle.get(key) ?? []);
    return {
      ...vehicle.toJSON(),
      healthScore: summary.healthScore,
      activeTyreCount: summary.activeTyreCount,
      tyresNeedingAttention: summary.tyresNeedingAttention,
      activeAlertsCount: alertsByVehicle.get(key) ?? 0,
    };
  });
}

export async function getVehicleById(userId, vehicleId) {
  const vehicle = await Vehicle.findOne({
    _id: vehicleId,
    userId,
    isArchived: false,
  });
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const tyres = await Tyre.find({ vehicleId, status: 'active' }).sort({
    position: 1,
  });
  const activeAlertsCount = await Alert.countDocuments({
    vehicleId,
    userId,
    status: { $in: ['active', 'read'] },
  });

  return { ...vehicle.toJSON(), tyres, activeAlertsCount };
}

export async function createVehicle(userId, payload) {
  const plate = payload.plate?.trim().toUpperCase() || '';
  await ensureUniquePlate(userId, plate);

  // First registered vehicle automatically becomes primary
  const existingCount = await Vehicle.countDocuments({
    userId,
    isArchived: false,
  });
  const isPrimary = existingCount === 0;

  return Vehicle.create({ ...payload, plate, userId, isPrimary });
}

export async function setPrimaryVehicle(userId, vehicleId) {
  const target = await Vehicle.findOne({
    _id: vehicleId,
    userId,
    isArchived: false,
  });
  if (!target) throw ApiError.notFound('Vehicle not found.');

  await Vehicle.updateMany(
    { userId, isArchived: false, _id: { $ne: target._id } },
    { $set: { isPrimary: false } },
  );

  target.isPrimary = true;
  await target.save();
  return target;
}

export async function updateVehicle(userId, vehicleId, payload) {
  const updateData = { ...payload };
  if (updateData.plate !== undefined) {
    updateData.plate = updateData.plate.trim().toUpperCase();
    await ensureUniquePlate(userId, updateData.plate, vehicleId);
  }

  const vehicle = await Vehicle.findOneAndUpdate(
    { _id: vehicleId, userId, isArchived: false },
    { $set: updateData },
    { new: true, runValidators: true },
  );
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');
  return vehicle;
}

export async function uploadVehicleImage(userId, vehicleId, file) {
  const vehicle = await Vehicle.findOne({
    _id: vehicleId,
    userId,
    isArchived: false,
  });
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');
  if (!file) {
    throw ApiError.badRequest('Vehicle image file is required.', 'IMAGE_REQUIRED');
  }

  const uploaded = await uploadImageBuffer(file.buffer, {
    userId,
    folderOverride: buildUserVehicleFolder(userId, vehicleId),
    tags: ['vehicle'],
  });

  const previousPublicId = vehicle.image?.publicId;
  vehicle.image = {
    publicId: uploaded.publicId,
    url: uploaded.secureUrl,
  };
  await vehicle.save();

  if (previousPublicId && previousPublicId !== uploaded.publicId) {
    await deleteImageAsset(previousPublicId);
  }
  return vehicle;
}

export async function archiveVehicle(userId, vehicleId) {
  const vehicle = await Vehicle.findOneAndUpdate(
    { _id: vehicleId, userId, isArchived: false },
    { $set: { isArchived: true, isPrimary: false } },
    { new: true },
  );
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  // If the archived vehicle was primary, promote the most recently updated remaining vehicle
  if (vehicle.isPrimary === false) {
    const hasPrimary = await Vehicle.exists({
      userId,
      isArchived: false,
      isPrimary: true,
    });
    if (!hasPrimary) {
      const next = await Vehicle.findOne({ userId, isArchived: false }).sort({
        updatedAt: -1,
      });
      if (next) {
        next.isPrimary = true;
        await next.save();
      }
    }
  }

  await Reminder.updateMany(
    { vehicleId, status: { $in: ['upcoming', 'due', 'overdue', 'snoozed'] } },
    { $set: { status: 'completed' } },
  );
  return { id: String(vehicle._id), archived: true };
}
