/// Centralized `/api/v1` endpoint constants matching the Express backend.
class ApiEndpoints {
  ApiEndpoints._();

  // Health
  static const String health = '/health';

  // Auth
  static const String register = '/auth/register';
  static const String login = '/auth/login';
  static const String refresh = '/auth/refresh';
  static const String logout = '/auth/logout';
  static const String logoutAll = '/auth/logout-all';
  static const String forgotPassword = '/auth/forgot-password';
  static const String resetPassword = '/auth/reset-password';

  // Profiles
  static const String profiles = '/profiles';
  static String profileById(String id) => '/profiles/$id';
  static String profilePin(String id) => '/profiles/$id/pin';
  static String verifyProfilePin(String id) => '/profiles/$id/pin/verify';

  // Catalog & Discovery
  static const String catalog = '/catalog';
  static String contentDetail(String id) => '/catalog/$id';
  static const String genres = '/genres';
  static const String search = '/search';
  static const String trending = '/recommendations/trending';
  static const String forYou = '/recommendations/for-you';

  // Playback & Watch History
  static const String playbackSessions = '/playback/sessions';
  static String playbackSession(String id) => '/playback/sessions/$id';
  static const String continueWatching = '/playback/continue-watching';
  static const String watchHistory = '/playback/history';
  static String deleteHistoryItem(String id) => '/playback/history/$id';

  // Engagement
  static const String watchlist = '/engagement/watchlist';
  static String watchlistItem(String contentId) => '/engagement/watchlist/$contentId';
  static const String ratings = '/engagement/ratings';
  static String contentRatings(String contentId) => '/engagement/ratings/$contentId';

  // Subscriptions, Devices & Notifications
  static const String subscriptionPlans = '/subscriptions/plans';
  static const String subscribe = '/subscriptions/subscribe';
  static const String mySubscription = '/subscriptions/me';
  static const String devices = '/devices';
  static String deviceById(String id) => '/devices/$id';
  static const String notifications = '/notifications';
  static String markNotificationRead(String id) => '/notifications/$id/read';
}
