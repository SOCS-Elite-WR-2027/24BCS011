import { PressureLog } from '../models/pressureLog.model.js';
import { Tyre } from '../models/tyre.model.js';
import { Vehicle } from '../models/vehicle.model.js';
import { ApiError } from '../utils/apiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { resolveAlertsByDedupKey, upsertAlert } from './alert.service.js';

function evaluatePressureStatus(pressurePsi, targetPsi) {
  const deviationPct =
    targetPsi > 0 ? ((pressurePsi - targetPsi) / targetPsi) * 100 : 0;

  if (deviationPct <= -20 || deviationPct >= 25) {
    return { status: 'critical', deviationPct: Number(deviationPct.toFixed(1)) };
  }
  if (deviationPct <= -10 || deviationPct >= 15) {
    return { status: 'caution', deviationPct: Number(deviationPct.toFixed(1)) };
  }
  return { status: 'safe', deviationPct: Number(deviationPct.toFixed(1)) };
}

export async function logPressure(userId, tyreId, payload) {
  const tyre = await Tyre.findOne({ _id: tyreId, userId });
  if (!tyre) throw ApiError.notFound('Tyre not found.');

  const vehicle = await Vehicle.findOne({ _id: tyre.vehicleId, userId });
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const targetPsi = tyre.targetPressurePsi || vehicle.recommendedFrontPsi || 33;
  const { status, deviationPct } = evaluatePressureStatus(
    payload.pressurePsi,
    targetPsi,
  );

  const log = await PressureLog.create({
    userId,
    vehicleId: vehicle._id,
    tyreId: tyre._id,
    pressurePsi: payload.pressurePsi,
    targetPsiSnapshot: targetPsi,
    deviationPct,
    odometerKm: payload.odometerKm,
    temperatureState: payload.temperatureState,
    status,
    note: payload.note,
    recordedAt: payload.recordedAt ? new Date(payload.recordedAt) : new Date(),
  });

  // Update tyre & vehicle snapshots
  tyre.lastPressurePsi = payload.pressurePsi;
  tyre.lastCheckedAt = log.recordedAt;
  if (payload.odometerKm > tyre.installedOdometerKm) {
    tyre.currentKm = Math.max(
      tyre.currentKm,
      payload.odometerKm - tyre.installedOdometerKm,
    );
  }
  await tyre.save();

  if (payload.odometerKm > vehicle.odometerKm) {
    vehicle.odometerKm = payload.odometerKm;
    await vehicle.save();
  }

  // Generate or resolve pressure alerts
  const dedupKey = `tyre:${tyre._id}:PRESSURE`;
  if (status === 'critical' || status === 'caution') {
    const direction = deviationPct < 0 ? 'under-inflated' : 'over-inflated';
    await upsertAlert({
      userId,
      vehicleId: vehicle._id,
      tyreId: tyre._id,
      source: 'pressure',
      code: deviationPct < 0 ? 'LOW_PRESSURE' : 'HIGH_PRESSURE',
      severity: status === 'critical' ? 'critical' : 'warning',
      title: `${tyre.position || 'Tyre'} ${status === 'critical' ? 'Critical' : 'Warning'}: ${direction}`,
      message: `Measured ${payload.pressurePsi} PSI vs target ${targetPsi} PSI (${deviationPct}%).`,
      dedupKey,
    });
  } else {
    await resolveAlertsByDedupKey(dedupKey);
  }

  return log;
}

export async function logBulkPressure(userId, vehicleId, payload) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, userId }).lean();
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const results = [];
  for (const entry of payload.entries) {
    const log = await logPressure(userId, entry.tyreId, {
      pressurePsi: entry.pressurePsi,
      odometerKm: payload.odometerKm,
      temperatureState: payload.temperatureState,
      note: entry.note,
    });
    results.push(log);
  }
  return results;
}

export async function listPressureLogs(userId, tyreId, query = {}) {
  const tyre = await Tyre.findOne({ _id: tyreId, userId }).lean();
  if (!tyre) throw ApiError.notFound('Tyre not found.');

  const { page, limit, skip } = parsePagination(query);
  const filter = { tyreId, userId };
  if (query.from || query.to) {
    filter.recordedAt = {};
    if (query.from) filter.recordedAt.$gte = new Date(query.from);
    if (query.to) filter.recordedAt.$lte = new Date(query.to);
  }

  const [items, total] = await Promise.all([
    PressureLog.find(filter).sort({ recordedAt: -1 }).skip(skip).limit(limit),
    PressureLog.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function deletePressureLog(userId, logId) {
  const deleted = await PressureLog.findOneAndDelete({ _id: logId, userId });
  if (!deleted) throw ApiError.notFound('Pressure log not found.');
  return { id: String(deleted._id), deleted: true };
}
