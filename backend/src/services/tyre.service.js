import { Tyre } from '../models/tyre.model.js';
import { Vehicle } from '../models/vehicle.model.js';
import { ApiError } from '../utils/apiError.js';

function resolveTargetPsi(vehicle, position) {
  if (position === 'SPARE' || position === 'SPARE_2') {
    return vehicle.recommendedSparePsi ?? 60;
  }
  if (position === 'FL' || position === 'FR') {
    return vehicle.recommendedFrontPsi ?? 33;
  }
  return vehicle.recommendedRearPsi ?? 32;
}

async function ensureUniqueSerial(userId, serialNumber, excludeTyreId = null) {
  if (!serialNumber) return;
  const normalized = serialNumber.trim().toUpperCase();
  const filter = {
    userId,
    serialNumber: normalized,
    ...(excludeTyreId ? { _id: { $ne: excludeTyreId } } : {}),
  };
  const existing = await Tyre.findOne(filter).lean();
  if (existing) {
    throw ApiError.conflict(
      `A tyre with serial number '${normalized}' is already registered.`,
      'DUPLICATE_SERIAL_NUMBER',
    );
  }
}

export async function listVehicleTyres(
  userId,
  vehicleId,
  { includeRetired = false } = {},
) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, userId }).lean();
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const filter = { vehicleId, userId };
  if (!includeRetired) filter.status = 'active';
  return Tyre.find(filter).sort({ status: 1, position: 1 });
}

export async function getTyreById(userId, tyreId) {
  const tyre = await Tyre.findOne({ _id: tyreId, userId });
  if (!tyre) throw ApiError.notFound('Tyre not found.');
  return tyre;
}

export async function createTyre(userId, vehicleId, payload) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, userId });
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const occupied = await Tyre.findOne({
    vehicleId,
    position: payload.position,
    status: 'active',
  }).lean();
  if (occupied) {
    throw ApiError.conflict(
      `An active tyre is already mounted at position ${payload.position}. Retire or replace it first.`,
      'POSITION_OCCUPIED',
    );
  }

  const serialNumber = payload.serialNumber?.trim().toUpperCase() || undefined;
  await ensureUniqueSerial(userId, serialNumber);

  const initialTread = payload.initialTreadMm ?? 8.0;
  const installedAt = payload.installedAt
    ? new Date(payload.installedAt)
    : new Date();
  const installedOdometerKm = payload.installedOdometerKm ?? vehicle.odometerKm;

  return Tyre.create({
    ...payload,
    serialNumber,
    userId,
    vehicleId,
    installedAt,
    installedOdometerKm,
    currentTreadMm: payload.currentTreadMm ?? initialTread,
    targetPressurePsi:
      payload.targetPressurePsi ?? resolveTargetPsi(vehicle, payload.position),
    lastRotatedKm: installedOdometerKm,
    lastAlignedKm: installedOdometerKm,
    positionHistory: [
      {
        fromPosition: null,
        toPosition: payload.position,
        odometerKm: installedOdometerKm,
        reason: 'install',
        changedAt: installedAt,
      },
    ],
  });
}

export async function updateTyre(userId, tyreId, payload) {
  const tyre = await Tyre.findOne({ _id: tyreId, userId });
  if (!tyre) throw ApiError.notFound('Tyre not found.');

  if (payload.serialNumber !== undefined) {
    const normalized = payload.serialNumber.trim().toUpperCase();
    await ensureUniqueSerial(userId, normalized, tyreId);
    tyre.serialNumber = normalized || undefined;
  }

  if (payload.position && payload.position !== tyre.position && tyre.status === 'active') {
    const occupied = await Tyre.findOne({
      _id: { $ne: tyreId },
      vehicleId: tyre.vehicleId,
      position: payload.position,
      status: 'active',
    }).lean();
    if (occupied) {
      throw ApiError.conflict(
        `Position ${payload.position} is already occupied by another active tyre.`,
        'POSITION_OCCUPIED',
      );
    }

    tyre.positionHistory.push({
      fromPosition: tyre.position,
      toPosition: payload.position,
      odometerKm: tyre.currentKm + (tyre.installedOdometerKm ?? 0),
      reason:
        payload.position.startsWith('SPARE') || tyre.position?.startsWith('SPARE')
          ? 'spare_swap'
          : 'rotation',
      changedAt: new Date(),
    });
    tyre.position = payload.position;
  }

  const editableFields = [
    'brand',
    'model',
    'sizeSpec',
    'category',
    'expectedLifespanKm',
    'dotCode',
    'installedAt',
    'installedOdometerKm',
    'initialTreadMm',
    'currentTreadMm',
    'targetPressurePsi',
    'purchaseCost',
  ];
  for (const field of editableFields) {
    if (payload[field] !== undefined) {
      tyre[field] = payload[field];
    }
  }

  await tyre.save();
  return tyre;
}

export async function retireTyre(userId, tyreId, { reason, finalOdometerKm }) {
  const tyre = await Tyre.findOne({ _id: tyreId, userId });
  if (!tyre) throw ApiError.notFound('Tyre not found.');
  if (tyre.status === 'retired') {
    throw ApiError.conflict('This tyre has already been retired.', 'ALREADY_RETIRED');
  }

  const previousPos = tyre.position;
  tyre.status = 'retired';
  tyre.position = null;
  tyre.retiredAt = new Date();
  tyre.retiredReason = reason;

  if (finalOdometerKm !== undefined) {
    tyre.currentKm = Math.max(
      tyre.currentKm,
      finalOdometerKm - (tyre.installedOdometerKm ?? 0),
    );
  }

  tyre.positionHistory.push({
    fromPosition: previousPos,
    toPosition: null,
    odometerKm:
      finalOdometerKm ?? (tyre.currentKm + (tyre.installedOdometerKm ?? 0)),
    reason: 'retire',
    changedAt: tyre.retiredAt,
  });

  await tyre.save();
  return tyre;
}
