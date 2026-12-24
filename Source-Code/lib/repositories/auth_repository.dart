import '../constants/api_constants.dart';
import '../models/api_response.dart';
import '../models/user_model.dart';
import '../services/api_client.dart';
import '../services/secure_storage_service.dart';

class AuthSession {
  const AuthSession({
    required this.user,
    required this.accessToken,
    required this.refreshToken,
    this.devVerificationToken,
  });

  final UserModel user;
  final String accessToken;
  final String refreshToken;
  final String? devVerificationToken;

  factory AuthSession.fromJson(dynamic raw) {
    final json = raw as Map<String, dynamic>;
    return AuthSession(
      user: UserModel.fromJson(json['user'] as Map<String, dynamic>),
      accessToken: json['accessToken'] as String,
      refreshToken: json['refreshToken'] as String,
      devVerificationToken: json['verificationToken'] as String?,
    );
  }
}

class PasswordResetRequestResult {
  const PasswordResetRequestResult({
    required this.message,
    this.devResetToken,
  });

  final String message;

  /// Returned by the backend only in non-production environments for local testing.
  final String? devResetToken;
}

/// Handles JWT registration, login, session restore, password reset, and logout.
class AuthRepository {
  AuthRepository({
    required ApiClient apiClient,
    required SecureStorageService secureStorage,
  })  : _api = apiClient,
        _storage = secureStorage;

  final ApiClient _api;
  final SecureStorageService _storage;

  Future<bool> hasStoredSession() => _storage.hasValidSessionToken();

  Future<AuthSession> login({
    required String email,
    required String password,
  }) async {
    final response = await _api.post<AuthSession>(
      ApiConstants.login,
      data: {'email': email.trim().toLowerCase(), 'password': password},
      fromData: AuthSession.fromJson,
    );
    final session = response.data!;
    await _storage.saveTokens(
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    );
    return session;
  }

  Future<AuthSession> register({
    required String name,
    required String email,
    required String phoneNumber,
    required String password,
    required bool acceptedTerms,
  }) async {
    final response = await _api.post<AuthSession>(
      ApiConstants.register,
      data: {
        'name': name.trim(),
        'email': email.trim().toLowerCase(),
        'phoneNumber': phoneNumber.trim(),
        'password': password,
        'acceptedTerms': acceptedTerms,
      },
      fromData: AuthSession.fromJson,
    );
    final session = response.data!;
    await _storage.saveTokens(
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    );
    return session;
  }

  Future<({UserModel? user, String message})> verifyEmail({
    required String token,
  }) async {
    final response = await _api.post<Map<String, dynamic>>(
      ApiConstants.verifyEmail,
      data: {'token': token.trim()},
      fromData: (raw) => raw as Map<String, dynamic>,
    );
    final data = response.data ?? const <String, dynamic>{};
    final userJson = data['user'];
    return (
      user: userJson is Map<String, dynamic> ? UserModel.fromJson(userJson) : null,
      message: (data['message'] as String?) ??
          response.message ??
          'Email verified successfully.',
    );
  }

  Future<PasswordResetRequestResult> resendEmailVerification({
    required String email,
  }) async {
    final response = await _api.post<Map<String, dynamic>>(
      ApiConstants.resendVerification,
      data: {'email': email.trim().toLowerCase()},
      fromData: (raw) => raw as Map<String, dynamic>,
    );
    final data = response.data ?? const <String, dynamic>{};
    return PasswordResetRequestResult(
      message: (data['message'] as String?) ??
          response.message ??
          'If an unverified account exists, a verification token has been sent.',
      devResetToken: data['verificationToken'] as String?,
    );
  }

  Future<ApiResponse<UserModel>> getCurrentUser() {
    return _api.get<UserModel>(
      ApiConstants.currentUser,
      fromData: (raw) => UserModel.fromJson(raw as Map<String, dynamic>),
    );
  }

  Future<PasswordResetRequestResult> requestPasswordReset({
    required String email,
  }) async {
    final response = await _api.post<Map<String, dynamic>>(
      ApiConstants.forgotPassword,
      data: {'email': email.trim().toLowerCase()},
      fromData: (raw) => raw as Map<String, dynamic>,
    );
    final data = response.data ?? const <String, dynamic>{};
    return PasswordResetRequestResult(
      message: (data['message'] as String?) ??
          response.message ??
          'If an account exists, a reset token has been sent.',
      devResetToken: data['resetToken'] as String?,
    );
  }

  Future<String> resetPassword({
    required String token,
    required String newPassword,
  }) async {
    final response = await _api.post<Map<String, dynamic>>(
      ApiConstants.resetPassword,
      data: {'token': token.trim(), 'newPassword': newPassword},
      fromData: (raw) => raw as Map<String, dynamic>,
    );
    return (response.data?['message'] as String?) ??
        response.message ??
        'Password updated successfully.';
  }

  Future<void> logout() async {
    final refreshToken = await _storage.readRefreshToken();
    try {
      await _api.post<dynamic>(
        ApiConstants.logout,
        data: {
          if (refreshToken != null && refreshToken.isNotEmpty)
            'refreshToken': refreshToken,
        },
      );
    } catch (_) {
      // Always clear local secure storage even if offline/token already expired
    } finally {
      await _storage.clearTokens();
    }
  }

  Future<void> clearLocalSession() => _storage.clearTokens();
}
