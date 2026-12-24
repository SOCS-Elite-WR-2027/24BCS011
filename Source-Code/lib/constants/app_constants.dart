/// Application-wide domain and UI constants for TyreTrack.
abstract final class AppConstants {
  static const String appName = 'TyreTrack';
  static const String appTagline = 'Smart Tyre Health Monitoring.';
  static const String appVersion = '1.0.0';

  // Default tyre safety thresholds
  static const double defaultInitialTreadMm = 8.0;
  static const double treadCautionMm = 3.0;
  static const double treadReplaceSoonMm = 2.0;
  static const double treadCriticalMm = 1.6;

  static const double pressureLowWarningPct = 10.0;
  static const double pressureLowCriticalPct = 20.0;
  static const double pressureHighWarningPct = 15.0;
  static const double axleImbalancePsi = 4.0;

  static const int defaultRotationIntervalKm = 10000;
  static const int defaultRotationIntervalDays = 180;
  static const int defaultAlignmentIntervalKm = 20000;
  static const int defaultAlignmentIntervalDays = 365;

  // Responsive layout breakpoints (logical pixels)
  static const double compactMaxWidth = 599;
  static const double mediumMaxWidth = 839;
  static const double maxContentWidth = 1120;

  // Network defaults
  static const Duration connectTimeout = Duration(seconds: 12);
  static const Duration receiveTimeout = Duration(seconds: 15);
  static const Duration sendTimeout = Duration(seconds: 15);
  static const Duration aiAnalysisTimeout = Duration(seconds: 35);

  // Tyre position codes
  static const List<String> tyrePositions = ['FL', 'FR', 'RL', 'RR', 'SPARE'];
}
