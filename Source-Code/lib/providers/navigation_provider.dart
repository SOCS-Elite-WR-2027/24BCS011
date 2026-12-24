import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core_providers.dart';

/// Tracks selected pressure/distance display preferences across screens.
class UnitPreferences {
  const UnitPreferences({
    this.pressureUnit = 'PSI',
    this.distanceUnit = 'km',
  });

  final String pressureUnit;
  final String distanceUnit;
}

class UnitPreferencesNotifier extends Notifier<UnitPreferences> {
  @override
  UnitPreferences build() {
    final storage = ref.watch(localStorageServiceProvider);
    return UnitPreferences(
      pressureUnit: storage.readPressureUnit(),
      distanceUnit: storage.readDistanceUnit(),
    );
  }

  Future<void> setPressureUnit(String unit) async {
    state = UnitPreferences(
      pressureUnit: unit,
      distanceUnit: state.distanceUnit,
    );
    await ref.read(localStorageServiceProvider).savePressureUnit(unit);
  }

  Future<void> setDistanceUnit(String unit) async {
    state = UnitPreferences(
      pressureUnit: state.pressureUnit,
      distanceUnit: unit,
    );
    await ref.read(localStorageServiceProvider).saveDistanceUnit(unit);
  }
}

final unitPreferencesProvider =
    NotifierProvider<UnitPreferencesNotifier, UnitPreferences>(
  UnitPreferencesNotifier.new,
);
