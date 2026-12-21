import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/constants/api_endpoints.dart';
import '../../../../core/errors/app_exception.dart';
import '../../../../core/errors/result.dart';
import '../../../../core/network/dio_client.dart';
import '../../home/data/models/content_summary.dart';

final catalogRepositoryProvider = Provider<CatalogRepository>((ref) {
  return CatalogRepository(dio: ref.watch(dioProvider));
});

class CatalogRepository {
  CatalogRepository({required this.dio});

  final Dio dio;

  Future<Result<ContentSummary>> getContentDetail(String contentId) async {
    try {
      final response = await dio.get<Map<String, dynamic>>(
        ApiEndpoints.contentDetail(contentId),
      );
      final payload =
          response.data?['data'] as Map<String, dynamic>? ?? response.data ?? {};
      return Success(ContentSummary.fromJson(payload));
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<Result<List<ContentSummary>>> getWatchlist({String? profileId}) async {
    try {
      final response = await dio.get<Map<String, dynamic>>(
        ApiEndpoints.watchlist,
        queryParameters: {
          'profileId': ?profileId,
        },
      );
      final raw = response.data?['data'] as List<dynamic>? ?? [];
      return Success(
        raw
            .whereType<Map<String, dynamic>>()
            .map(ContentSummary.fromJson)
            .toList(),
      );
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<Result<void>> addToWatchlist(
    String contentId, {
    String? profileId,
  }) async {
    try {
      await dio.post<void>(
        ApiEndpoints.watchlist,
        data: {
          'contentId': contentId,
          'profileId': ?profileId,
        },
      );
      return const Success(null);
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<Result<void>> removeFromWatchlist(String contentId) async {
    try {
      await dio.delete<void>(ApiEndpoints.watchlistItem(contentId));
      return const Success(null);
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<Result<List<ContentSummary>>> search(String query) async {
    try {
      final response = await dio.get<Map<String, dynamic>>(
        ApiEndpoints.search,
        queryParameters: {'q': query.trim()},
      );
      final raw = response.data?['data'] as List<dynamic>? ?? [];
      return Success(
        raw
            .whereType<Map<String, dynamic>>()
            .map(ContentSummary.fromJson)
            .toList(),
      );
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }
}
