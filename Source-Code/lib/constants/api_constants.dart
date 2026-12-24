/// Centralized REST API paths matching the TyreTrack Node.js/Express backend.
abstract final class ApiConstants {
  static const String apiVersion = '/api/v1';

  // System
  static const String health = '$apiVersion/health';

  // Auth & Users
  static const String register = '$apiVersion/auth/register';
  static const String login = '$apiVersion/auth/login';
  static const String refreshToken = '$apiVersion/auth/refresh';
  static const String logout = '$apiVersion/auth/logout';
  static const String logoutAll = '$apiVersion/auth/logout-all';
  static const String forgotPassword = '$apiVersion/auth/forgot-password';
  static const String resetPassword = '$apiVersion/auth/reset-password';
  static const String verifyEmail = '$apiVersion/auth/verify-email';
  static const String resendVerification =
      '$apiVersion/auth/resend-verification';
  static const String currentUser = '$apiVersion/users/me';
  static const String userDevices = '$apiVersion/users/me/devices';

  // Vehicles
  static const String vehicles = '$apiVersion/vehicles';
  static String vehicleById(String vehicleId) => '$vehicles/$vehicleId';
  static String vehiclePrimary(String vehicleId) =>
      '$vehicles/$vehicleId/primary';
  static String vehicleImage(String vehicleId) => '$vehicles/$vehicleId/image';
  static String vehicleTyres(String vehicleId) => '$vehicles/$vehicleId/tyres';
  static String vehicleMaintenance(String vehicleId) =>
      '$vehicles/$vehicleId/maintenance';
  static String vehicleTripChecks(String vehicleId) =>
      '$vehicles/$vehicleId/trip-checks';
  static String vehicleBulkPressureLogs(String vehicleId) =>
      '$vehicles/$vehicleId/pressure-logs/bulk';
  static String vehicleAnalytics(String vehicleId) =>
      '$vehicles/$vehicleId/analytics';

  // Tyres & Telemetry
  static const String tyres = '$apiVersion/tyres';
  static String tyreById(String tyreId) => '$tyres/$tyreId';
  static String tyreRetire(String tyreId) => '$tyres/$tyreId/retire';
  static String tyrePressureLogs(String tyreId) =>
      '$tyres/$tyreId/pressure-logs';
  static String tyreInspections(String tyreId) => '$tyres/$tyreId/inspections';

  // Inspections & Cloudinary Upload
  static const String inspectionUploadSignature =
      '$apiVersion/inspections/upload-signature';
  static const String inspectionAnalyze = '$apiVersion/inspections/analyze';
  static String inspectionById(String inspectionId) =>
      '$apiVersion/inspections/$inspectionId';
  static String inspectionOverride(String inspectionId) =>
      '$apiVersion/inspections/$inspectionId/override';

  // Maintenance, Alerts & Reminders
  static const String maintenance = '$apiVersion/maintenance';
  static String maintenanceById(String logId) => '$maintenance/$logId';
  static const String pressureLogs = '$apiVersion/pressure-logs';
  static String pressureLogById(String logId) => '$pressureLogs/$logId';
  static const String alerts = '$apiVersion/alerts';
  static String alertRead(String alertId) => '$alerts/$alertId/read';
  static String alertDismiss(String alertId) => '$alerts/$alertId/dismiss';
  static const String reminders = '$apiVersion/reminders';
  static String reminderSnooze(String reminderId) =>
      '$reminders/$reminderId/snooze';
}
