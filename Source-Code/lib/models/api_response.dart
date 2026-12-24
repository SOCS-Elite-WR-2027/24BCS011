/// Standard pagination metadata returned by the TyreTrack backend API.
class ApiPaginationMeta {
  const ApiPaginationMeta({
    required this.page,
    required this.limit,
    required this.total,
  });

  final int page;
  final int limit;
  final int total;

  bool get hasMore => page * limit < total;

  factory ApiPaginationMeta.fromJson(Map<String, dynamic> json) {
    return ApiPaginationMeta(
      page: (json['page'] as num?)?.toInt() ?? 1,
      limit: (json['limit'] as num?)?.toInt() ?? 20,
      total: (json['total'] as num?)?.toInt() ?? 0,
    );
  }
}

/// Standard API response envelope:
/// `{ "success": true, "data": ..., "meta": { ... } }`
class ApiResponse<T> {
  const ApiResponse({
    required this.success,
    this.data,
    this.meta,
    this.message,
  });

  final bool success;
  final T? data;
  final ApiPaginationMeta? meta;
  final String? message;

  factory ApiResponse.fromJson(
    Map<String, dynamic> json,
    T Function(dynamic raw)? fromData,
  ) {
    final rawData = json['data'];
    final rawMeta = json['meta'];
    return ApiResponse<T>(
      success: json['success'] as bool? ?? true,
      data: fromData != null && rawData != null ? fromData(rawData) : rawData as T?,
      meta: rawMeta is Map<String, dynamic>
          ? ApiPaginationMeta.fromJson(rawMeta)
          : null,
      message: json['message'] as String?,
    );
  }
}
