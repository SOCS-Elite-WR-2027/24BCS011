import '../constants/api_constants.dart';
import '../models/api_response.dart';
import '../models/dashboard_models.dart';
import '../services/api_client.dart';

/// Repository for vehicle maintenance records including atomic tyre rotations.
class MaintenanceRepository {
  MaintenanceRepository(this._api);

  final ApiClient _api;

  Future<ApiResponse<List<MaintenanceItem>>> fetchLogs(
    String vehicleId, {
    String? type,
    int limit = 50,
  }) {
    return _api.get<List<MaintenanceItem>>(
      ApiConstants.vehicleMaintenance(vehicleId),
      queryParameters: {
        'limit': limit,
        if (type != null && type.isNotEmpty) 'type': type,
      },
      fromData: (raw) => (raw as List<dynamic>)
          .map((item) => MaintenanceItem.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<ApiResponse<MaintenanceItem>> createLog(
    String vehicleId,
    Map<String, dynamic> body,
  ) {
    return _api.post<MaintenanceItem>(
      ApiConstants.vehicleMaintenance(vehicleId),
      data: body,
      fromData: (raw) => MaintenanceItem.fromJson(raw as Map<String, dynamic>),
    );
  }

  Future<void> deleteLog(String logId) async {
    await _api.delete<dynamic>(ApiConstants.maintenanceById(logId));
  }
}
