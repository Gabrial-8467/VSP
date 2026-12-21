import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/constants/api_endpoints.dart';
import '../../../../core/errors/app_exception.dart';
import '../../../../core/errors/result.dart';
import '../../../../core/network/dio_client.dart';
import 'models/content_summary.dart';

final homeRepositoryProvider = Provider<HomeRepository>((ref) {
  return HomeRepository(dio: ref.watch(dioProvider));
});

class HomeRepository {
  HomeRepository({required this.dio});

  final Dio dio;

  Future<Result<List<ContentSummary>>> fetchTrending() =>
      _fetchList(ApiEndpoints.trending);

  Future<Result<List<ContentSummary>>> fetchForYou({String? profileId}) =>
      _fetchList(
        ApiEndpoints.forYou,
        queryParameters: {'profileId': ?profileId},
      );

  Future<Result<List<ContentSummary>>> fetchContinueWatching({
    String? profileId,
  }) =>
      _fetchList(
        ApiEndpoints.continueWatching,
        queryParameters: {'profileId': ?profileId},
      );

  Future<Result<List<ContentSummary>>> fetchCatalog() =>
      _fetchList(ApiEndpoints.catalog);

  Future<Result<List<ContentSummary>>> _fetchList(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    try {
      final response = await dio.get<Map<String, dynamic>>(
        path,
        queryParameters: queryParameters,
      );
      final raw = response.data?['data'] as List<dynamic>? ?? [];
      final items = raw
          .whereType<Map<String, dynamic>>()
          .map(ContentSummary.fromJson)
          .toList();
      return Success(items);
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }
}
