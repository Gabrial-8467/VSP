import 'dart:async';
import 'package:dio/dio.dart';
import '../constants/api_endpoints.dart';
import '../storage/secure_storage_service.dart';

/// Attaches `Authorization: Bearer <token>` to outgoing requests and
/// handles 401 responses with a concurrency-safe single-flight token refresh.
class AuthInterceptor extends Interceptor {
  AuthInterceptor({
    required this.dio,
    required this.storage,
    required this.onSessionExpired,
  });

  final Dio dio;
  final SecureStorageService storage;
  final void Function() onSessionExpired;

  Completer<String?>? _refreshCompleter;

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final token = await storage.getAccessToken();
    if (token != null && token.isNotEmpty) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final statusCode = err.response?.statusCode;
    final path = err.requestOptions.path;

    // Never intercept 401s from auth endpoints themselves to avoid loops.
    if (statusCode != 401 ||
        path.contains(ApiEndpoints.login) ||
        path.contains(ApiEndpoints.register) ||
        path.contains(ApiEndpoints.refresh)) {
      handler.next(err);
      return;
    }

    final newAccessToken = await _refreshTokenSingleFlight();
    if (newAccessToken == null) {
      await storage.clearAll();
      onSessionExpired();
      handler.next(err);
      return;
    }

    // Retry the original request with the fresh access token.
    final retryOptions = err.requestOptions;
    retryOptions.headers['Authorization'] = 'Bearer $newAccessToken';
    try {
      final response = await dio.fetch<dynamic>(retryOptions);
      handler.resolve(response);
    } on DioException catch (retryErr) {
      handler.next(retryErr);
    }
  }

  Future<String?> _refreshTokenSingleFlight() async {
    if (_refreshCompleter != null) {
      return _refreshCompleter!.future;
    }

    _refreshCompleter = Completer<String?>();
    try {
      final refreshToken = await storage.getRefreshToken();
      if (refreshToken == null || refreshToken.isEmpty) {
        _refreshCompleter!.complete(null);
        return null;
      }

      // Use a clean Dio instance without interceptors for the refresh call.
      final refreshDio = Dio(BaseOptions(baseUrl: dio.options.baseUrl));
      final response = await refreshDio.post<Map<String, dynamic>>(
        ApiEndpoints.refresh,
        data: {'refreshToken': refreshToken},
      );

      final data = response.data?['data'] as Map<String, dynamic>? ?? response.data;
      final tokenMap = data?['tokens'] as Map<String, dynamic>? ?? data;
      final access = tokenMap?['accessToken'] as String?;
      final refresh = tokenMap?['refreshToken'] as String?;

      if (access != null && refresh != null) {
        await storage.saveTokens(accessToken: access, refreshToken: refresh);
        _refreshCompleter!.complete(access);
        return access;
      }

      _refreshCompleter!.complete(null);
      return null;
    } catch (_) {
      _refreshCompleter!.complete(null);
      return null;
    } finally {
      _refreshCompleter = null;
    }
  }
}
