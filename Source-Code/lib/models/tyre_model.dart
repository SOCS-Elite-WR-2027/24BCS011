/// Health classification shared across cards, charts, and alerts.
enum TyreHealthStatus { optimal, caution, critical, inspectionRequired }

/// Audit entry recording installation, rotation, spare swap, and retirement.
class TyrePositionHistoryEntry {
  const TyrePositionHistoryEntry({
    this.fromPosition,
    this.toPosition,
    required this.odometerKm,
    required this.reason,
    required this.changedAt,
  });

  final String? fromPosition;
  final String? toPosition;
  final int odometerKm;
  final String reason;
  final DateTime changedAt;

  factory TyrePositionHistoryEntry.fromJson(Map<String, dynamic> json) {
    return TyrePositionHistoryEntry(
      fromPosition: json['fromPosition'] as String?,
      toPosition: json['toPosition'] as String?,
      odometerKm: (json['odometerKm'] as num?)?.toInt() ?? 0,
      reason: json['reason'] as String? ?? 'rotation',
      changedAt: json['changedAt'] is String
          ? (DateTime.tryParse(json['changedAt'] as String) ?? DateTime.now())
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() => {
        'fromPosition': fromPosition,
        'toPosition': toPosition,
        'odometerKm': odometerKm,
        'reason': reason,
        'changedAt': changedAt.toIso8601String(),
      };
}

/// Individual tyre telemetry & lifecycle model.
class TyreModel {
  const TyreModel({
    required this.id,
    required this.vehicleId,
    required this.position,
    required this.brand,
    required this.model,
    required this.sizeSpec,
    required this.currentPressurePsi,
    required this.targetPressurePsi,
    required this.currentTreadMm,
    this.initialTreadMm = 8.0,
    this.estimatedRemainingKm = 0,
    this.serialNumber = '',
    this.category = 'all_season',
    this.expectedLifespanKm,
    this.dotCode,
    this.status = 'active',
    this.installedAt,
    this.installedOdometerKm = 0,
    this.currentKm = 0,
    this.lastCheckedAt,
    this.retiredAt,
    this.retiredReason,
    this.positionHistory = const [],
  });

  final String id;
  final String vehicleId;
  final String position;
  final String brand;
  final String model;
  final String sizeSpec;
  final double currentPressurePsi;
  final double targetPressurePsi;
  final double currentTreadMm;
  final double initialTreadMm;
  final int estimatedRemainingKm;
  final String serialNumber;
  final String category;
  final int? expectedLifespanKm;
  final String? dotCode;
  final String status;
  final DateTime? installedAt;
  final int installedOdometerKm;
  final int currentKm;
  final DateTime? lastCheckedAt;
  final DateTime? retiredAt;
  final String? retiredReason;
  final List<TyrePositionHistoryEntry> positionHistory;

  static const int inspectionOverdueDays = 30;

  bool get isActive => status == 'active';
  bool get isSpare => position.toUpperCase().startsWith('SPARE');
  bool get hasPressureReading => currentPressurePsi > 0;
  bool get hasTreadReading => currentTreadMm > 0;

  bool get isInspectionOverdue {
    if (lastCheckedAt == null) return false;
    return DateTime.now().difference(lastCheckedAt!).inDays >
        inspectionOverdueDays;
  }

  /// True when missing a pressure reading or last check is stale (>30 days).
  bool get needsInspection =>
      isActive && (!hasPressureReading || isInspectionOverdue);

  double? get pressureDeltaPsi =>
      hasPressureReading ? currentPressurePsi - targetPressurePsi : null;

  /// Percentage of usable tread remaining (100% = new, 0% = at 1.6 mm legal limit).
  double get treadLifePercent {
    final usable = initialTreadMm - 1.6;
    if (usable <= 0 || !hasTreadReading) return 0;
    return (((currentTreadMm - 1.6) / usable) * 100).clamp(0, 100);
  }

  /// Percentage of usable tread worn away (0% = new, 100% = legal minimum).
  double get wearPercent =>
      hasTreadReading ? (100.0 - treadLifePercent).clamp(0, 100) : 0;

  TyreHealthStatus get healthStatus {
    final pressureDiffPct = targetPressurePsi > 0 && hasPressureReading
        ? ((currentPressurePsi - targetPressurePsi).abs() / targetPressurePsi) *
            100
        : 0.0;

    if ((hasTreadReading && currentTreadMm <= 1.6) || pressureDiffPct >= 20) {
      return TyreHealthStatus.critical;
    }
    if ((hasTreadReading && currentTreadMm <= 3.0) || pressureDiffPct >= 10) {
      return TyreHealthStatus.caution;
    }
    if (needsInspection) {
      return TyreHealthStatus.inspectionRequired;
    }
    return TyreHealthStatus.optimal;
  }

  String get healthLabel => switch (healthStatus) {
        TyreHealthStatus.optimal => 'Healthy',
        TyreHealthStatus.caution => 'Needs Attention',
        TyreHealthStatus.critical => 'Critical',
        TyreHealthStatus.inspectionRequired => 'Inspection Required',
      };

  static String formatCategory(String raw) {
    return switch (raw) {
      'all_season' => 'All-Season',
      'summer' => 'Summer',
      'winter' => 'Winter',
      'all_terrain' => 'All-Terrain',
      'highway' => 'Highway',
      'performance' => 'Performance',
      'spare_compact' => 'Compact Spare',
      _ => 'Other',
    };
  }

  factory TyreModel.fromJson(Map<String, dynamic> json) {
    final rawHistory = json['positionHistory'];
    final history = rawHistory is List<dynamic>
        ? rawHistory
            .whereType<Map<String, dynamic>>()
            .map(TyrePositionHistoryEntry.fromJson)
            .toList()
        : const <TyrePositionHistoryEntry>[];

    return TyreModel(
      id: (json['id'] ?? json['_id'] ?? '') as String,
      vehicleId: json['vehicleId'] as String? ?? '',
      position: (json['position'] as String?) ?? 'RETIRED',
      brand: json['brand'] as String? ?? '',
      model: json['model'] as String? ?? '',
      sizeSpec: json['sizeSpec'] as String? ?? '',
      currentPressurePsi:
          ((json['lastPressurePsi'] ?? json['currentPressurePsi']) as num?)
                  ?.toDouble() ??
              0.0,
      targetPressurePsi: (json['targetPressurePsi'] as num?)?.toDouble() ?? 33.0,
      currentTreadMm: (json['currentTreadMm'] as num?)?.toDouble() ?? 0.0,
      initialTreadMm: (json['initialTreadMm'] as num?)?.toDouble() ?? 8.0,
      estimatedRemainingKm:
          (json['estimatedRemainingKm'] as num?)?.toInt() ?? 0,
      serialNumber: json['serialNumber'] as String? ?? '',
      category: json['category'] as String? ?? 'all_season',
      expectedLifespanKm: (json['expectedLifespanKm'] as num?)?.toInt(),
      dotCode: json['dotCode'] as String?,
      status: json['status'] as String? ?? 'active',
      installedAt: json['installedAt'] is String
          ? DateTime.tryParse(json['installedAt'] as String)
          : null,
      installedOdometerKm: (json['installedOdometerKm'] as num?)?.toInt() ?? 0,
      currentKm: (json['currentKm'] as num?)?.toInt() ?? 0,
      lastCheckedAt: json['lastCheckedAt'] is String
          ? DateTime.tryParse(json['lastCheckedAt'] as String)
          : null,
      retiredAt: json['retiredAt'] is String
          ? DateTime.tryParse(json['retiredAt'] as String)
          : null,
      retiredReason: json['retiredReason'] as String?,
      positionHistory: history,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'vehicleId': vehicleId,
        'position': position,
        'brand': brand,
        'model': model,
        'sizeSpec': sizeSpec,
        'currentPressurePsi': currentPressurePsi,
        'targetPressurePsi': targetPressurePsi,
        'currentTreadMm': currentTreadMm,
        'initialTreadMm': initialTreadMm,
        'estimatedRemainingKm': estimatedRemainingKm,
        'serialNumber': serialNumber,
        'category': category,
        'expectedLifespanKm': expectedLifespanKm,
        'dotCode': dotCode,
        'status': status,
        'installedAt': installedAt?.toIso8601String(),
        'installedOdometerKm': installedOdometerKm,
        'currentKm': currentKm,
        'lastCheckedAt': lastCheckedAt?.toIso8601String(),
        'retiredAt': retiredAt?.toIso8601String(),
        'retiredReason': retiredReason,
        'positionHistory': positionHistory.map((e) => e.toJson()).toList(),
      };
}
