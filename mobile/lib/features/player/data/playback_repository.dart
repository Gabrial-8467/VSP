import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/constants/api_endpoints.dart';
import '../../../../core/errors/app_exception.dart';
import '../../../../core/errors/result.dart';
import '../../../../core/network/dio_client.dart';

class PlaybackSession {
  const PlaybackSession({
    required this.sessionId,
    required this.streamUrl,
    this.resumePositionSeconds = 0,
  });

  final String sessionId;
  final String streamUrl;
  final int resumePositionSeconds;

  factory PlaybackSession.fromJson(Map<String, dynamic> json) {
    return PlaybackSession(
      sessionId: json['sessionId'] as String? ?? json['id'] as String? ?? '',
      streamUrl: json['streamUrl'] as String? ?? json['playbackUrl'] as String? ?? '',
      resumePositionSeconds: json['resumePositionSeconds'] as int? ?? 0,
    );
  }
}

final playbackRepositoryProvider = Provider<PlaybackRepository>((ref) {
  return PlaybackRepository(dio: ref.watch(dioProvider));
});

class PlaybackRepository {
  PlaybackRepository({required this.dio});

  final Dio dio;

  Future<Result<PlaybackSession>> createSession({
    required String contentId,
    String? profileId,
  }) async {
    try {
      final response = await dio.post<Map<String, dynamic>>(
        ApiEndpoints.playbackSessions,
        data: {
          'contentId': contentId,
          'profileId': ?profileId,
        },
      );
      final payload =
          response.data?['data'] as Map<String, dynamic>? ?? response.data ?? {};
      return Success(PlaybackSession.fromJson(payload));
    } on DioException catch (e) {
      return Failure(mapDioException(e));
    } catch (e) {
      return Failure(ServerException(e.toString()));
    }
  }

  Future<void> sendHeartbeat({
    required String sessionId,
    required int positionSeconds,
  }) async {
    try {
      await dio.patch<void>(
        ApiEndpoints.playbackSession(sessionId),
        data: {'positionSeconds': positionSeconds},
      );
    } catch (_) {
      // Heartbeat failures are non-fatal; next tick will sync.
    }
  }

  Future<void> endSession(String sessionId) async {
    try {
      await dio.delete<void>(ApiEndpoints.playbackSession(sessionId));
    } catch (_) {}
  }
}
