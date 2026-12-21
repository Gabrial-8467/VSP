import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/constants/api_endpoints.dart';
import '../../../../core/errors/app_exception.dart';
import '../../../../core/errors/result.dart';
import '../../../../core/network/dio_client.dart';
import 'models/profile_model.dart';

final profileRepositoryProvider = Provider<ProfileRepository>((ref) {
  return ProfileRepository(dio: ref.watch(dioProvider));
});

class ProfileRepository {
  ProfileRepository({required this.dio});

  final Dio dio;

  Future<Result<List<ProfileModel>>> listProfiles() async {
    try {
      final response = await dio.get<Map<String, dynamic>>(
        ApiEndpoints.profiles,
      );
      final raw = response.data?['data'] as List<dynamic>? ?? [];
      final profiles = raw
          .whereType<Map<String, dynamic>>()
          .map(ProfileModel.fromJson)
          .toList();
      return Success(profiles);
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<Result<ProfileModel>> createProfile({
    required String name,
    bool isKids = false,
  }) async {
    try {
      final response = await dio.post<Map<String, dynamic>>(
        ApiEndpoints.profiles,
        data: {'name': name.trim(), 'isKids': isKids},
      );
      final payload =
          response.data?['data'] as Map<String, dynamic>? ?? response.data ?? {};
      return Success(ProfileModel.fromJson(payload));
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<Result<ProfileModel>> updateProfile({
    required String profileId,
    required String name,
    bool? isKids,
  }) async {
    try {
      final response = await dio.patch<Map<String, dynamic>>(
        ApiEndpoints.profileById(profileId),
        data: {
          'name': name.trim(),
          'isKids': ?isKids,
        },
      );
      final payload =
          response.data?['data'] as Map<String, dynamic>? ?? response.data ?? {};
      return Success(ProfileModel.fromJson(payload));
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }
}
