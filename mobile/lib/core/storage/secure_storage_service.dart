import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

final secureStorageProvider = Provider<SecureStorageService>((ref) {
  return SecureStorageService();
});

/// Encrypted key-value storage for sensitive session data (JWTs, active profile).
class SecureStorageService {
  SecureStorageService({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  final FlutterSecureStorage _storage;

  static const _accessTokenKey = 'cine_access_token';
  static const _refreshTokenKey = 'cine_refresh_token';
  static const _activeProfileIdKey = 'cine_active_profile_id';

  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await Future.wait([
      _storage.write(key: _accessTokenKey, value: accessToken),
      _storage.write(key: _refreshTokenKey, value: refreshToken),
    ]);
  }

  Future<String?> getAccessToken() => _storage.read(key: _accessTokenKey);

  Future<String?> getRefreshToken() => _storage.read(key: _refreshTokenKey);

  Future<void> saveActiveProfileId(String profileId) =>
      _storage.write(key: _activeProfileIdKey, value: profileId);

  Future<String?> getActiveProfileId() =>
      _storage.read(key: _activeProfileIdKey);

  Future<void> clearActiveProfileId() =>
      _storage.delete(key: _activeProfileIdKey);

  Future<void> clearAll() => _storage.deleteAll();
}
