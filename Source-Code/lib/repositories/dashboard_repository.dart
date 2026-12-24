import '../constants/api_constants.dart';
import '../models/dashboard_models.dart';
import '../models/tyre_model.dart';
import '../models/vehicle_model.dart';
import '../services/api_client.dart';

/// Aggregates real-time dashboard data from TyreTrack `/api/v1` endpoints.
class DashboardRepository {
  DashboardRepository(this._api);

  final ApiClient _api;

  Future<List<VehicleModel>> fetchVehicles() async {
    final res = await _api.get<List<VehicleModel>>(
      ApiConstants.vehicles,
      fromData: (raw) => (raw as List<dynamic>)
          .map((item) => VehicleModel.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
    return res.data ?? const [];
  }

  Future<List<TyreModel>> fetchVehicleTyres(String vehicleId) async {
    final res = await _api.get<List<TyreModel>>(
      ApiConstants.vehicleTyres(vehicleId),
      fromData: (raw) => (raw as List<dynamic>)
          .map((item) => TyreModel.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
    return res.data ?? const [];
  }

  Future<VehicleAnalytics?> fetchVehicleAnalytics(String vehicleId) async {
    final res = await _api.get<VehicleAnalytics>(
      ApiConstants.vehicleAnalytics(vehicleId),
      fromData: (raw) =>
          VehicleAnalytics.fromJson(raw as Map<String, dynamic>),
    );
    return res.data;
  }

  Future<List<MaintenanceItem>> fetchMaintenance(String vehicleId) async {
    final res = await _api.get<List<MaintenanceItem>>(
      ApiConstants.vehicleMaintenance(vehicleId),
      queryParameters: const {'limit': 10},
      fromData: (raw) => (raw as List<dynamic>)
          .map((item) => MaintenanceItem.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
    return res.data ?? const [];
  }

  Future<List<ReminderItem>> fetchReminders(String vehicleId) async {
    final res = await _api.get<List<ReminderItem>>(
      ApiConstants.reminders,
      queryParameters: {'vehicleId': vehicleId},
      fromData: (raw) => (raw as List<dynamic>)
          .map((item) => ReminderItem.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
    return res.data ?? const [];
  }

  Future<List<AlertItem>> fetchAlerts(String vehicleId) async {
    final res = await _api.get<List<AlertItem>>(
      ApiConstants.alerts,
      queryParameters: {'vehicleId': vehicleId, 'limit': 15},
      fromData: (raw) => (raw as List<dynamic>)
          .map((item) => AlertItem.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
    return res.data ?? const [];
  }
}
