/// Standardized error types surfaced across services, repositories, and UI.
enum AppErrorType {
  network,
  timeout,
  unauthorized,
  forbidden,
  notFound,
  validation,
  server,
  cancelled,
  unknown,
}

/// Application-level exception decoupled from Dio or raw HTTP details.
class AppException implements Exception {
  const AppException({
    required this.message,
    required this.type,
    this.code,
    this.statusCode,
    this.requestId,
    this.details = const [],
  });

  final String message;
  final AppErrorType type;
  final String? code;
  final int? statusCode;
  final String? requestId;
  final List<String> details;

  bool get isRecoverable =>
      type == AppErrorType.network ||
      type == AppErrorType.timeout ||
      type == AppErrorType.server;

  factory AppException.network([String? message]) => AppException(
        message: message ??
            'No internet connection. Please check your network and try again.',
        type: AppErrorType.network,
        code: 'NETWORK_ERROR',
      );

  factory AppException.timeout([String? message]) => AppException(
        message: message ??
            'The server took too long to respond. Please try again shortly.',
        type: AppErrorType.timeout,
        code: 'TIMEOUT_ERROR',
      );

  factory AppException.unauthorized([String? message]) => AppException(
        message: message ?? 'Your session has expired. Please sign in again.',
        type: AppErrorType.unauthorized,
        code: 'UNAUTHORIZED',
        statusCode: 401,
      );

  @override
  String toString() => 'AppException($type, code: $code, status: $statusCode): $message';
}
