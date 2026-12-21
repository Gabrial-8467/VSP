import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/constants/api_endpoints.dart';
import '../../../../core/errors/app_exception.dart';
import '../../../../core/errors/result.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/storage/secure_storage_service.dart';
import 'models/auth_models.dart';

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(
    dio: ref.watch(dioProvider),
    storage: ref.watch(secureStorageProvider),
  );
});

class AuthRepository {
  AuthRepository({
    required this.dio,
    required this.storage,
  });

  final Dio dio;
  final SecureStorageService storage;

  Future<Result<AuthTokens>> login({
    required String email,
    required String password,
  }) async {
    try {
      final response = await dio.post<Map<String, dynamic>>(
        ApiEndpoints.login,
        data: {'email': email.trim(), 'password': password},
      );
      final payload =
          response.data?['data'] as Map<String, dynamic>? ?? response.data ?? {};
      final tokens = AuthTokens.fromJson(payload);
      await storage.saveTokens(
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      );
      return Success(tokens);
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<Result<AuthTokens>> register({
    required String email,
    required String password,
  }) async {
    try {
      final response = await dio.post<Map<String, dynamic>>(
        ApiEndpoints.register,
        data: {'email': email.trim(), 'password': password},
      );
      final payload =
          response.data?['data'] as Map<String, dynamic>? ?? response.data ?? {};
      final tokens = AuthTokens.fromJson(payload);
      if (tokens.accessToken.isNotEmpty) {
        await storage.saveTokens(
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        );
      }
      return Success(tokens);
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<void> logout() async {
    try {
      final refreshToken = await storage.getRefreshToken();
      if (refreshToken != null && refreshToken.isNotEmpty) {
        await dio.post<void>(
          ApiEndpoints.logout,
          data: {'refreshToken': refreshToken},
        );
      }
    } catch (_) {
      // Always clear local session even if server logout fails.
    } finally {
      await storage.clearAll();
    }
  }

  Future<bool> hasValidSession() async {
    final token = await storage.getAccessToken();
    return token != null && token.isNotEmpty;
  }
}
