/// Vehicle profile with live per-vehicle tyre health summary fields.
class VehicleModel {
  const VehicleModel({
    required this.id,
    required this.name,
    required this.make,
    required this.model,
    required this.year,
    required this.plate,
    required this.odometerKm,
    required this.recommendedFrontPsi,
    required this.recommendedRearPsi,
    this.vehicleType = 'sedan',
    this.fuelType = 'petrol',
    this.imageUrl = '',
    this.recommendedSparePsi = 60,
    this.healthScore = 100,
    this.activeTyreCount = 0,
    this.tyresNeedingAttention = 0,
    this.activeAlertsCount = 0,
    this.isPrimary = false,
    this.rotationIntervalKm = 10000,
    this.alignmentIntervalKm = 20000,
  });

  final String id;
  final String name;
  final String make;
  final String model;
  final int year;
  final String plate;
  final String vehicleType;
  final String fuelType;
  final String imageUrl;
  final int odometerKm;
  final double recommendedFrontPsi;
  final double recommendedRearPsi;
  final double recommendedSparePsi;
  final int healthScore;
  final int activeTyreCount;
  final int tyresNeedingAttention;
  final int activeAlertsCount;
  final bool isPrimary;
  final int rotationIntervalKm;
  final int alignmentIntervalKm;

  VehicleModel copyWith({bool? isPrimary}) {
    return VehicleModel(
      id: id,
      name: name,
      make: make,
      model: model,
      year: year,
      plate: plate,
      vehicleType: vehicleType,
      fuelType: fuelType,
      imageUrl: imageUrl,
      odometerKm: odometerKm,
      recommendedFrontPsi: recommendedFrontPsi,
      recommendedRearPsi: recommendedRearPsi,
      recommendedSparePsi: recommendedSparePsi,
      healthScore: healthScore,
      activeTyreCount: activeTyreCount,
      tyresNeedingAttention: tyresNeedingAttention,
      activeAlertsCount: activeAlertsCount,
      isPrimary: isPrimary ?? this.isPrimary,
      rotationIntervalKm: rotationIntervalKm,
      alignmentIntervalKm: alignmentIntervalKm,
    );
  }

  factory VehicleModel.fromJson(Map<String, dynamic> json) {
    final imageObj = json['image'];
    final imageUrl = imageObj is Map<String, dynamic>
        ? (imageObj['url'] as String? ?? '')
        : '';

    return VehicleModel(
      id: (json['id'] ?? json['_id'] ?? '') as String,
      name: json['name'] as String? ?? '',
      make: json['make'] as String? ?? '',
      model: json['model'] as String? ?? '',
      year: (json['year'] as num?)?.toInt() ?? DateTime.now().year,
      plate: (json['plate'] ?? json['registrationNumber'] ?? '') as String,
      vehicleType: json['vehicleType'] as String? ?? 'sedan',
      fuelType: json['fuelType'] as String? ?? 'petrol',
      imageUrl: imageUrl,
      odometerKm: (json['odometerKm'] as num?)?.toInt() ?? 0,
      recommendedFrontPsi:
          (json['recommendedFrontPsi'] as num?)?.toDouble() ?? 33.0,
      recommendedRearPsi:
          (json['recommendedRearPsi'] as num?)?.toDouble() ?? 32.0,
      recommendedSparePsi:
          (json['recommendedSparePsi'] as num?)?.toDouble() ?? 60.0,
      healthScore: (json['healthScore'] as num?)?.toInt() ?? 100,
      activeTyreCount: (json['activeTyreCount'] as num?)?.toInt() ?? 0,
      tyresNeedingAttention:
          (json['tyresNeedingAttention'] as num?)?.toInt() ?? 0,
      activeAlertsCount: (json['activeAlertsCount'] as num?)?.toInt() ?? 0,
      isPrimary: json['isPrimary'] as bool? ?? false,
      rotationIntervalKm:
          (json['rotationIntervalKm'] as num?)?.toInt() ?? 10000,
      alignmentIntervalKm:
          (json['alignmentIntervalKm'] as num?)?.toInt() ?? 20000,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'make': make,
        'model': model,
        'year': year,
        'plate': plate,
        'vehicleType': vehicleType,
        'fuelType': fuelType,
        'image': {'url': imageUrl},
        'odometerKm': odometerKm,
        'recommendedFrontPsi': recommendedFrontPsi,
        'recommendedRearPsi': recommendedRearPsi,
        'recommendedSparePsi': recommendedSparePsi,
        'healthScore': healthScore,
        'activeTyreCount': activeTyreCount,
        'tyresNeedingAttention': tyresNeedingAttention,
        'activeAlertsCount': activeAlertsCount,
        'isPrimary': isPrimary,
        'rotationIntervalKm': rotationIntervalKm,
        'alignmentIntervalKm': alignmentIntervalKm,
      };
}
