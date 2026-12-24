import 'package:flutter/foundation.dart';

/// Deployment environment selector controlled via `--dart-define=ENV=prod`.
enum AppEnvironment { dev, staging, prod }

/// Centralized API configuration supporting Android emulator, Web, and cloud envs.
abstract final class ApiConfig {
  static const String _envRaw =
      String.fromEnvironment('ENV', defaultValue: 'dev');
  static const String _baseUrlOverride =
      String.fromEnvironment('API_BASE_URL', defaultValue: '');

  static AppEnvironment get environment => switch (_envRaw.toLowerCase()) {
        'prod' || 'production' => AppEnvironment.prod,
        'staging' => AppEnvironment.staging,
        _ => AppEnvironment.dev,
      };

  static bool get isProduction => environment == AppEnvironment.prod;
  static bool get enableNetworkLogging => !isProduction && kDebugMode;

  /// Base origin (no trailing slash). Override with `--dart-define=API_BASE_URL=...`.
  static String get baseUrl {
    if (_baseUrlOverride.isNotEmpty) {
      return _baseUrlOverride.endsWith('/')
          ? _baseUrlOverride.substring(0, _baseUrlOverride.length - 1)
          : _baseUrlOverride;
    }

    return switch (environment) {
      AppEnvironment.prod => 'https://api.tyretrack.app',
      AppEnvironment.staging => 'https://staging-api.tyretrack.app',
      AppEnvironment.dev => _defaultDevBaseUrl,
    };
  }

  /// On Android emulators, `10.0.2.2` maps to host machine localhost.
  static String get _defaultDevBaseUrl {
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:5000';
    }
    return 'http://localhost:5000';
  }
}
