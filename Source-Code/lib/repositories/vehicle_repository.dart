import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../constants/api_constants.dart';
import '../models/api_response.dart';
import '../models/vehicle_model.dart';
import '../services/api_client.dart';

/// Repository for full vehicle CRUD and multipart vehicle image upload.
class VehicleRepository {
  VehicleRepository(this._api);

  final ApiClient _api;

  Future<ApiResponse<List<VehicleModel>>> fetchVehicles() {
    return _api.get<List<VehicleModel>>(
      ApiConstants.vehicles,
      fromData: (raw) => (raw as List<dynamic>)
          .map((item) => VehicleModel.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<ApiResponse<VehicleModel>> fetchVehicle(String vehicleId) {
    return _api.get<VehicleModel>(
      ApiConstants.vehicleById(vehicleId),
      fromData: (raw) => VehicleModel.fromJson(raw as Map<String, dynamic>),
    );
  }

  Future<ApiResponse<VehicleModel>> createVehicle(Map<String, dynamic> body) {
    return _api.post<VehicleModel>(
      ApiConstants.vehicles,
      data: body,
      fromData: (raw) => VehicleModel.fromJson(raw as Map<String, dynamic>),
    );
  }

  Future<ApiResponse<VehicleModel>> updateVehicle(
    String vehicleId,
    Map<String, dynamic> body,
  ) {
    return _api.patch<VehicleModel>(
      ApiConstants.vehicleById(vehicleId),
      data: body,
      fromData: (raw) => VehicleModel.fromJson(raw as Map<String, dynamic>),
    );
  }

  Future<void> deleteVehicle(String vehicleId) async {
    await _api.delete<dynamic>(ApiConstants.vehicleById(vehicleId));
  }

  Future<ApiResponse<VehicleModel>> setPrimaryVehicle(String vehicleId) {
    return _api.patch<VehicleModel>(
      ApiConstants.vehiclePrimary(vehicleId),
      fromData: (raw) => VehicleModel.fromJson(raw as Map<String, dynamic>),
    );
  }

  Future<ApiResponse<VehicleModel>> uploadVehicleImage({
    required String vehicleId,
    required Uint8List bytes,
    required String filename,
    String mimeType = 'image/jpeg',
  }) {
    final formData = FormData.fromMap({
      'image': MultipartFile.fromBytes(
        bytes,
        filename: filename,
        contentType: DioMediaType.parse(mimeType),
      ),
    });

    return _api.post<VehicleModel>(
      ApiConstants.vehicleImage(vehicleId),
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
      fromData: (raw) => VehicleModel.fromJson(raw as Map<String, dynamic>),
    );
  }
}
