import { TripCheck } from '../models/tripCheck.model.js';
import { Tyre } from '../models/tyre.model.js';
import { Vehicle } from '../models/vehicle.model.js';
import { ApiError } from '../utils/apiError.js';

export async function evaluateTripCheck(
  userId,
  vehicleId,
  { plannedDistanceKm, loadMode },
) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, userId }).lean();
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const tyres = await Tyre.find({ vehicleId, status: 'active' }).lean();
  const warnings = [];
  const loadBonusPsi = loadMode === 'heavy' ? 2 : 0;

  const byPos = new Map(tyres.map((t) => [t.position, t]));

  for (const tyre of tyres) {
    if (tyre.position === 'SPARE') continue;
    const targetPsi = (tyre.targetPressurePsi || 33) + loadBonusPsi;
    const diffPct =
      targetPsi > 0 ? ((tyre.lastPressurePsi - targetPsi) / targetPsi) * 100 : 0;

    if (tyre.lastPressurePsi > 0 && diffPct <= -20) {
      warnings.push({
        tyreId: String(tyre._id),
        position: tyre.position,
        code: 'CRITICAL_LOW_PRESSURE',
        severity: 'critical',
        message: `${tyre.position} is critically low (${tyre.lastPressurePsi} PSI vs ${targetPsi} PSI target).`,
        recommendation: `Inflate ${tyre.position} to ${targetPsi} PSI before departure.`,
      });
    } else if (tyre.lastPressurePsi > 0 && diffPct <= -10) {
      warnings.push({
        tyreId: String(tyre._id),
        position: tyre.position,
        code: 'LOW_PRESSURE',
        severity: 'warning',
        message: `${tyre.position} is under-inflated (${tyre.lastPressurePsi} PSI vs ${targetPsi} PSI).`,
        recommendation: `Top up ${tyre.position} to ${targetPsi} PSI for ${loadMode} load.`,
      });
    }

    if (tyre.currentTreadMm <= 1.6) {
      warnings.push({
        tyreId: String(tyre._id),
        position: tyre.position,
        code: 'CRITICAL_TREAD',
        severity: 'critical',
        message: `${tyre.position} tread is at legal minimum (${tyre.currentTreadMm.toFixed(1)} mm).`,
        recommendation: 'Replace this tyre before taking a long trip.',
      });
    } else if (tyre.currentTreadMm <= 3.0) {
      warnings.push({
        tyreId: String(tyre._id),
        position: tyre.position,
        code: 'LOW_TREAD',
        severity: 'warning',
        message: `${tyre.position} tread is low (${tyre.currentTreadMm.toFixed(1)} mm).`,
        recommendation: 'Drive cautiously on wet roads and schedule replacement.',
      });
    }

    if (tyre.estimatedRemainingKm > 0 && plannedDistanceKm > tyre.estimatedRemainingKm) {
      warnings.push({
        tyreId: String(tyre._id),
        position: tyre.position,
        code: 'INSUFFICIENT_REMAINING_LIFE',
        severity: 'warning',
        message: `${tyre.position} estimated life (${tyre.estimatedRemainingKm} km) is less than planned trip (${plannedDistanceKm} km).`,
        recommendation: 'Have this tyre inspected before departure.',
      });
    }
  }

  for (const [leftPos, rightPos, axle] of [
    ['FL', 'FR', 'Front'],
    ['RL', 'RR', 'Rear'],
  ]) {
    const left = byPos.get(leftPos);
    const right = byPos.get(rightPos);
    if (left?.lastPressurePsi && right?.lastPressurePsi) {
      const diff = Math.abs(left.lastPressurePsi - right.lastPressurePsi);
      if (diff >= 4) {
        warnings.push({
          position: `${leftPos}/${rightPos}`,
          code: 'AXLE_IMBALANCE',
          severity: 'warning',
          message: `${axle} axle pressure imbalance of ${diff.toFixed(1)} PSI.`,
          recommendation: 'Equalize left and right tyre pressures.',
        });
      }
    }
  }

  const hasCritical = warnings.some((w) => w.severity === 'critical');
  const hasWarning = warnings.some((w) => w.severity === 'warning');
  const verdict = hasCritical ? 'unsafe' : hasWarning ? 'caution' : 'safe';

  return TripCheck.create({
    userId,
    vehicleId,
    plannedDistanceKm,
    loadMode,
    verdict,
    warnings,
  });
}

export async function listTripChecks(userId, vehicleId) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, userId }).lean();
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');
  return TripCheck.find({ vehicleId, userId }).sort({ checkedAt: -1 }).limit(30);
}
