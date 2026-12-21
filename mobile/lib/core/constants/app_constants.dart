/// Application-wide constants for timeouts, intervals, and pagination.
class AppConstants {
  AppConstants._();

  static const Duration connectTimeout = Duration(seconds: 15);
  static const Duration receiveTimeout = Duration(seconds: 20);
  static const Duration sendTimeout = Duration(seconds: 20);

  /// Interval for sending playback position heartbeats to the backend.
  static const Duration playbackHeartbeatInterval = Duration(seconds: 10);

  /// Debounce duration for search input.
  static const Duration searchDebounce = Duration(milliseconds: 400);

  static const int defaultPageSize = 20;
}
