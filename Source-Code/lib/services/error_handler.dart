import 'package:dio/dio.dart';

import '../models/app_exception.dart';

/// Translates Dio/network/unknown failures into consistent [AppException] objects.
abstract final class ErrorHandler {
  static AppException map(Object error) {
    if (error is AppException) return error;

    if (error is DioException) {
      return _mapDioException(error);
    }

    return AppException(
      message: 'Something went wrong. Please try again.',
      type: AppErrorType.unknown,
      code: 'UNKNOWN_ERROR',
      details: [error.toString()],
    );
  }

  static AppException _mapDioException(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
        return AppException.timeout();

      case DioExceptionType.connectionError:
        return AppException.network();

      case DioExceptionType.cancel:
        return const AppException(
          message: 'Request was cancelled.',
          type: AppErrorType.cancelled,
          code: 'REQUEST_CANCELLED',
        );

      case DioExceptionType.badResponse:
        return _mapStatusResponse(e.response);

      case DioExceptionType.badCertificate:
        return const AppException(
          message: 'Secure connection failed. Please check server certificate.',
          type: AppErrorType.network,
          code: 'TLS_ERROR',
        );

      case DioExceptionType.unknown:
        return AppException.network(
          'Unable to reach TyreTrack servers. Check your connection and retry.',
        );
    }
  }

  static AppException _mapStatusResponse(Response<dynamic>? response) {
    final status = response?.statusCode;
    final body = response?.data;

    String? serverMessage;
    String? serverCode;
    String? requestId;
    List<String> details = const [];

    if (body is Map<String, dynamic>) {
      requestId = body['requestId'] as String?;
      final errorObj = body['error'];
      if (errorObj is Map<String, dynamic>) {
        serverMessage = errorObj['message'] as String?;
        serverCode = errorObj['code'] as String?;
        final rawDetails = errorObj['details'];
        if (rawDetails is List) {
          details = rawDetails.map((e) => e.toString()).toList();
        }
      } else if (body['message'] is String) {
        serverMessage = body['message'] as String;
      }
    }

    return switch (status) {
      400 || 422 => AppException(
          message: serverMessage ?? 'Please review your input and try again.',
          type: AppErrorType.validation,
          code: serverCode ?? 'VALIDATION_ERROR',
          statusCode: status,
          requestId: requestId,
          details: details,
        ),
      401 => AppException(
          message: serverMessage ?? 'Your session has expired. Please sign in.',
          type: AppErrorType.unauthorized,
          code: serverCode ?? 'UNAUTHORIZED',
          statusCode: 401,
          requestId: requestId,
        ),
      403 => AppException(
          message: serverMessage ?? 'You do not have permission for this action.',
          type: AppErrorType.forbidden,
          code: serverCode ?? 'FORBIDDEN',
          statusCode: 403,
          requestId: requestId,
        ),
      404 => AppException(
          message: serverMessage ?? 'The requested record was not found.',
          type: AppErrorType.notFound,
          code: serverCode ?? 'NOT_FOUND',
          statusCode: 404,
          requestId: requestId,
        ),
      429 => AppException(
          message:
              serverMessage ?? 'Too many requests. Please wait a moment and retry.',
          type: AppErrorType.server,
          code: serverCode ?? 'RATE_LIMITED',
          statusCode: 429,
          requestId: requestId,
        ),
      final s? when s >= 500 => AppException(
          message: serverMessage ??
              'Server is temporarily unavailable. Please try again shortly.',
          type: AppErrorType.server,
          code: serverCode ?? 'SERVER_ERROR',
          statusCode: s,
          requestId: requestId,
        ),
      _ => AppException(
          message: serverMessage ?? 'Request failed. Please try again.',
          type: AppErrorType.unknown,
          code: serverCode ?? 'HTTP_ERROR',
          statusCode: status,
          requestId: requestId,
          details: details,
        ),
    };
  }
}
