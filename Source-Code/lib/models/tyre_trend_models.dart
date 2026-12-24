/// Historical pressure reading returned by `GET /api/v1/tyres/:tyreId/pressure-logs`.
class PressureLogEntry {
  const PressureLogEntry({
    required this.id,
    required this.tyreId,
    required this.pressurePsi,
    required this.targetPsiSnapshot,
    required this.deviationPct,
    required this.odometerKm,
    required this.status,
    required this.recordedAt,
    this.temperatureState = 'cold',
    this.note,
  });

  final String id;
  final String tyreId;
  final double pressurePsi;
  final double targetPsiSnapshot;
  final double deviationPct;
  final int odometerKm;
  final String status;
  final DateTime recordedAt;
  final String temperatureState;
  final String? note;

  factory PressureLogEntry.fromJson(Map<String, dynamic> json) {
    return PressureLogEntry(
      id: (json['id'] ?? json['_id'] ?? '') as String,
      tyreId: json['tyreId'] as String? ?? '',
      pressurePsi: (json['pressurePsi'] as num?)?.toDouble() ?? 0.0,
      targetPsiSnapshot: (json['targetPsiSnapshot'] as num?)?.toDouble() ?? 0.0,
      deviationPct: (json['deviationPct'] as num?)?.toDouble() ?? 0.0,
      odometerKm: (json['odometerKm'] as num?)?.toInt() ?? 0,
      status: json['status'] as String? ?? 'safe',
      temperatureState: json['temperatureState'] as String? ?? 'cold',
      note: json['note'] as String?,
      recordedAt: json['recordedAt'] is String
          ? (DateTime.tryParse(json['recordedAt'] as String) ?? DateTime.now())
          : DateTime.now(),
    );
  }
}

/// Historical tread inspection returned by `GET /api/v1/tyres/:tyreId/inspections`.
class TreadInspectionEntry {
  const TreadInspectionEntry({
    required this.id,
    required this.tyreId,
    required this.inspectionType,
    required this.status,
    required this.recordedAt,
    this.estimatedTreadMm,
    this.manualOverrideMm,
    this.remainingLifePercent,
    this.wearPattern = 'unknown',
    this.overallConfidence = 0.0,
    this.imageUrl = '',
  });

  final String id;
  final String tyreId;
  final String inspectionType;
  final String status;
  final DateTime recordedAt;
  final double? estimatedTreadMm;
  final double? manualOverrideMm;
  final double? remainingLifePercent;
  final String wearPattern;
  final double overallConfidence;
  final String imageUrl;

  double? get effectiveTreadMm => manualOverrideMm ?? estimatedTreadMm;

  factory TreadInspectionEntry.fromJson(Map<String, dynamic> json) {
    final overrideObj = json['manualOverride'];
    final imageObj = json['image'];
    return TreadInspectionEntry(
      id: (json['id'] ?? json['_id'] ?? '') as String,
      tyreId: json['tyreId'] as String? ?? '',
      inspectionType: json['inspectionType'] as String? ?? 'tread',
      status: json['status'] as String? ?? 'completed',
      estimatedTreadMm: (json['estimatedTreadMm'] as num?)?.toDouble(),
      manualOverrideMm: overrideObj is Map<String, dynamic>
          ? (overrideObj['depthMm'] as num?)?.toDouble()
          : null,
      remainingLifePercent: (json['remainingLifePercent'] as num?)?.toDouble(),
      wearPattern: json['wearPattern'] as String? ?? 'unknown',
      overallConfidence: (json['overallConfidence'] as num?)?.toDouble() ?? 0.0,
      imageUrl: imageObj is Map<String, dynamic>
          ? (imageObj['secureUrl'] as String? ?? '')
          : '',
      recordedAt: json['recordedAt'] is String
          ? (DateTime.tryParse(json['recordedAt'] as String) ?? DateTime.now())
          : DateTime.now(),
    );
  }
}
