import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/app_exception.dart';
import '../models/dashboard_models.dart';
import '../models/tyre_model.dart';
import '../models/vehicle_model.dart';
import '../services/error_handler.dart';
import 'core_providers.dart';

class DashboardState {
  const DashboardState({
    this.isLoading = false,
    this.isRefreshing = false,
    this.error,
    this.vehicles = const [],
    this.selectedVehicleId,
    this.tyres = const [],
    this.analytics,
    this.reminders = const [],
    this.alerts = const [],
    this.maintenanceLogs = const [],
  });

  final bool isLoading;
  final bool isRefreshing;
  final AppException? error;
  final List<VehicleModel> vehicles;
  final String? selectedVehicleId;
  final List<TyreModel> tyres;
  final VehicleAnalytics? analytics;
  final List<ReminderItem> reminders;
  final List<AlertItem> alerts;
  final List<MaintenanceItem> maintenanceLogs;

  VehicleModel? get selectedVehicle {
    if (vehicles.isEmpty) return null;
    if (selectedVehicleId != null) {
      for (final v in vehicles) {
        if (v.id == selectedVehicleId) return v;
      }
    }
    for (final v in vehicles) {
      if (v.isPrimary) return v;
    }
    return vehicles.first;
  }

  int get unreadAlertsCount => alerts.where((a) => a.isUnread).length;

  int get overallHealthScore {
    if (analytics != null) return analytics!.healthScore.clamp(0, 100);
    if (selectedVehicle != null) {
      return selectedVehicle!.healthScore.clamp(0, 100);
    }
    return 0;
  }

  double get averageTreadMm {
    if (analytics != null && analytics!.activeTyreCount > 0) {
      return analytics!.averageTreadMm;
    }
    final active = tyres.where((t) => t.position != 'SPARE').toList();
    if (active.isEmpty) return 0;
    final total = active.fold<double>(0, (sum, t) => sum + t.currentTreadMm);
    return total / active.length;
  }

  /// Strict per-vehicle filter ensuring tyre lookups never leak across vehicles.
  TyreModel? tyreAt(String position) {
    final activeId = selectedVehicle?.id;
    for (final tyre in tyres) {
      if (activeId != null && tyre.vehicleId != activeId) continue;
      if (tyre.position.toUpperCase() == position.toUpperCase()) return tyre;
    }
    return null;
  }

  /// Combines pressure checks, alerts, and maintenance logs strictly for the selected vehicle.
  List<DashboardActivity> get recentActivities {
    final activeId = selectedVehicle?.id;
    final items = <DashboardActivity>[];

    for (final log in maintenanceLogs) {
      if (activeId != null && log.vehicleId != activeId) continue;
      items.add(
        DashboardActivity(
          kind: ActivityKind.maintenance,
          title: _capitalize(log.type),
          subtitle:
              '${log.odometerKm} km${log.serviceCenter != null ? ' • ${log.serviceCenter}' : ''}',
          timestamp: log.performedAt,
        ),
      );
    }

    for (final tyre in tyres) {
      if (activeId != null && tyre.vehicleId != activeId) continue;
      if (tyre.lastCheckedAt != null && tyre.currentPressurePsi > 0) {
        items.add(
          DashboardActivity(
            kind: ActivityKind.pressure,
            title: '${tyre.position} Pressure Check',
            subtitle:
                '${tyre.currentPressurePsi.toStringAsFixed(1)} PSI (target ${tyre.targetPressurePsi.toStringAsFixed(0)} PSI)',
            timestamp: tyre.lastCheckedAt!,
          ),
        );
      }
    }

    for (final alert in alerts) {
      if (activeId != null && alert.vehicleId != activeId) continue;
      items.add(
        DashboardActivity(
          kind: alert.source == 'tread' || alert.source == 'damage'
              ? ActivityKind.inspection
              : ActivityKind.alert,
          title: alert.title,
          subtitle: alert.message,
          timestamp: alert.createdAt,
        ),
      );
    }

    items.sort((a, b) => b.timestamp.compareTo(a.timestamp));
    return items.take(8).toList();
  }

  DashboardState copyWith({
    bool? isLoading,
    bool? isRefreshing,
    AppException? error,
    bool clearError = false,
    List<VehicleModel>? vehicles,
    String? selectedVehicleId,
    List<TyreModel>? tyres,
    VehicleAnalytics? analytics,
    bool clearAnalytics = false,
    List<ReminderItem>? reminders,
    List<AlertItem>? alerts,
    List<MaintenanceItem>? maintenanceLogs,
  }) {
    return DashboardState(
      isLoading: isLoading ?? this.isLoading,
      isRefreshing: isRefreshing ?? this.isRefreshing,
      error: clearError ? null : (error ?? this.error),
      vehicles: vehicles ?? this.vehicles,
      selectedVehicleId: selectedVehicleId ?? this.selectedVehicleId,
      tyres: tyres ?? this.tyres,
      analytics: clearAnalytics ? null : (analytics ?? this.analytics),
      reminders: reminders ?? this.reminders,
      alerts: alerts ?? this.alerts,
      maintenanceLogs: maintenanceLogs ?? this.maintenanceLogs,
    );
  }

  static String _capitalize(String s) =>
      s.isEmpty ? s : '${s[0].toUpperCase()}${s.substring(1)}';
}

/// Manages multiple vehicles with strict request-version isolation so data
/// from one vehicle can never mix into another during rapid switching.
class DashboardNotifier extends Notifier<DashboardState> {
  int _requestVersion = 0;

  @override
  DashboardState build() => const DashboardState();

  Future<void> load({bool isRefresh = false}) async {
    final version = ++_requestVersion;
    state = state.copyWith(
      isLoading: !isRefresh,
      isRefreshing: isRefresh,
      clearError: true,
    );

    final repo = ref.read(dashboardRepositoryProvider);
    final localStorage = ref.read(localStorageServiceProvider);

    try {
      final vehicles = await repo.fetchVehicles();
      if (version != _requestVersion) return;

      if (vehicles.isEmpty) {
        state = const DashboardState(isLoading: false, isRefreshing: false);
        return;
      }

      final savedId = localStorage.readSelectedVehicleId();
      final selected = _pickInitialVehicle(
        vehicles,
        preferredId: state.selectedVehicleId ?? savedId,
      );

      await _loadVehicleDetails(vehicles, selected.id, version);
    } catch (error) {
      if (version != _requestVersion) return;
      state = state.copyWith(
        isLoading: false,
        isRefreshing: false,
        error: ErrorHandler.map(error),
      );
    }
  }

  Future<void> selectVehicle(String vehicleId) async {
    if (vehicleId == state.selectedVehicleId && !state.isLoading) return;
    final version = ++_requestVersion;
    await ref.read(localStorageServiceProvider).saveSelectedVehicleId(vehicleId);

    // Immediately clear previous vehicle's tyres, charts, alerts & maintenance
    // so data from two different vehicles is never mixed on screen.
    state = DashboardState(
      isLoading: true,
      vehicles: state.vehicles,
      selectedVehicleId: vehicleId,
    );

    await _loadVehicleDetails(state.vehicles, vehicleId, version);
  }

  Future<void> setPrimaryVehicle(String vehicleId) async {
    await ref.read(vehicleRepositoryProvider).setPrimaryVehicle(vehicleId);
    final updated = [
      for (final v in state.vehicles) v.copyWith(isPrimary: v.id == vehicleId),
    ]..sort((a, b) => (b.isPrimary ? 1 : 0).compareTo(a.isPrimary ? 1 : 0));

    state = state.copyWith(vehicles: updated);
    await selectVehicle(vehicleId);
  }

  VehicleModel _pickInitialVehicle(
    List<VehicleModel> vehicles, {
    String? preferredId,
  }) {
    if (preferredId != null) {
      for (final v in vehicles) {
        if (v.id == preferredId) return v;
      }
    }
    for (final v in vehicles) {
      if (v.isPrimary) return v;
    }
    return vehicles.first;
  }

  Future<void> _loadVehicleDetails(
    List<VehicleModel> vehicles,
    String vehicleId,
    int version,
  ) async {
    final repo = ref.read(dashboardRepositoryProvider);

    final results = await Future.wait<Object?>([
      _safe(() => repo.fetchVehicleTyres(vehicleId), <TyreModel>[]),
      _safe(() => repo.fetchVehicleAnalytics(vehicleId), null),
      _safe(() => repo.fetchReminders(vehicleId), <ReminderItem>[]),
      _safe(() => repo.fetchAlerts(vehicleId), <AlertItem>[]),
      _safe(() => repo.fetchMaintenance(vehicleId), <MaintenanceItem>[]),
    ]);

    // Discard stale responses if the user switched vehicles while loading
    if (version != _requestVersion) return;

    final tyres = (results[0] as List<TyreModel>)
        .where((t) => t.vehicleId == vehicleId)
        .toList();
    final reminders = (results[2] as List<ReminderItem>)
        .where((r) => r.vehicleId == vehicleId)
        .toList();
    final alerts = (results[3] as List<AlertItem>)
        .where((a) => a.vehicleId == vehicleId)
        .toList();
    final maintenance = (results[4] as List<MaintenanceItem>)
        .where((m) => m.vehicleId == vehicleId)
        .toList();

    state = DashboardState(
      isLoading: false,
      isRefreshing: false,
      vehicles: vehicles,
      selectedVehicleId: vehicleId,
      tyres: tyres,
      analytics: results[1] as VehicleAnalytics?,
      reminders: reminders,
      alerts: alerts,
      maintenanceLogs: maintenance,
    );
  }

  Future<T> _safe<T>(Future<T> Function() fn, T fallback) async {
    try {
      return await fn();
    } catch (_) {
      return fallback;
    }
  }
}

final dashboardProvider = NotifierProvider<DashboardNotifier, DashboardState>(
  DashboardNotifier.new,
);
