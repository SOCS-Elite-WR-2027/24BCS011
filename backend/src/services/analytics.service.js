import { MaintenanceLog } from '../models/maintenanceLog.model.js';
import { Tyre } from '../models/tyre.model.js';
import { Vehicle } from '../models/vehicle.model.js';
import { ApiError } from '../utils/apiError.js';

export async function getVehicleAnalytics(userId, vehicleId) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, userId }).lean();
  if (!vehicle) throw ApiError.notFound('Vehicle not found.');

  const [tyres, maintenanceLogs] = await Promise.all([
    Tyre.find({ vehicleId, status: 'active' }).lean(),
    MaintenanceLog.find({ vehicleId }).lean(),
  ]);

  const totalMaintenanceSpend = maintenanceLogs.reduce(
    (sum, item) => sum + (item.cost || 0),
    0,
  );
  const totalTyrePurchaseSpend = tyres.reduce(
    (sum, t) => sum + (t.purchaseCost || 0),
    0,
  );

  const avgTreadMm =
    tyres.length > 0
      ? Number(
          (
            tyres.reduce((sum, t) => sum + (t.currentTreadMm ?? 0), 0) /
            tyres.length
          ).toFixed(2),
        )
      : 0;

  const minRemainingKm =
    tyres.length > 0
      ? Math.min(...tyres.map((t) => t.estimatedRemainingKm ?? 0))
      : 0;

  // Compute simple composite vehicle tyre health score (0-100)
  let penalties = 0;
  for (const tyre of tyres) {
    if (tyre.currentTreadMm <= 1.6) penalties += 30;
    else if (tyre.currentTreadMm <= 3.0) penalties += 12;

    if (tyre.lastPressurePsi > 0 && tyre.targetPressurePsi > 0) {
      const diffPct =
        (Math.abs(tyre.lastPressurePsi - tyre.targetPressurePsi) /
          tyre.targetPressurePsi) *
        100;
      if (diffPct >= 20) penalties += 25;
      else if (diffPct >= 10) penalties += 10;
    }
  }
  const healthScore = Math.max(0, 100 - penalties);

  return {
    vehicleId,
    healthScore,
    activeTyreCount: tyres.length,
    averageTreadMm: avgTreadMm,
    minEstimatedRemainingKm: minRemainingKm,
    totalMaintenanceSpend,
    totalTyrePurchaseSpend,
    totalSpend: totalMaintenanceSpend + totalTyrePurchaseSpend,
  };
}
