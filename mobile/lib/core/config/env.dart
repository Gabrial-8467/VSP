/// Compile-time environment configuration.
///
/// Override at build/run time via:
/// `flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000/api/v1`
class Env {
  Env._();

  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://192.168.1.22:3000/api/v1',
  );

  static const String appName = 'CINÉ';
}
