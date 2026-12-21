import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/dio_client.dart';
import '../../data/auth_repository.dart';

enum AuthStatus { unknown, authenticated, unauthenticated }

class AuthState {
  const AuthState({
    required this.status,
    this.isLoading = false,
    this.errorMessage,
  });

  final AuthStatus status;
  final bool isLoading;
  final String? errorMessage;

  AuthState copyWith({
    AuthStatus? status,
    bool? isLoading,
    String? errorMessage,
  }) {
    return AuthState(
      status: status ?? this.status,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: errorMessage,
    );
  }
}

final authProvider = NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);

class AuthNotifier extends Notifier<AuthState> {
  @override
  AuthState build() {
    ref.listen(sessionExpiredSignalProvider, (_, _) {
      state = const AuthState(status: AuthStatus.unauthenticated);
    });
    _checkInitialSession();
    return const AuthState(status: AuthStatus.unknown);
  }

  Future<void> _checkInitialSession() async {
    final hasSession = await ref.read(authRepositoryProvider).hasValidSession();
    state = AuthState(
      status:
          hasSession ? AuthStatus.authenticated : AuthStatus.unauthenticated,
    );
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    final result = await ref
        .read(authRepositoryProvider)
        .login(email: email, password: password);

    return result.when(
      success: (_) {
        state = const AuthState(status: AuthStatus.authenticated);
        return true;
      },
      failure: (err) {
        state = state.copyWith(
          isLoading: false,
          errorMessage: err.message,
        );
        return false;
      },
    );
  }

  Future<bool> register(String email, String password) async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    final result = await ref
        .read(authRepositoryProvider)
        .register(email: email, password: password);

    return result.when(
      success: (_) {
        state = const AuthState(status: AuthStatus.authenticated);
        return true;
      },
      failure: (err) {
        state = state.copyWith(
          isLoading: false,
          errorMessage: err.message,
        );
        return false;
      },
    );
  }

  Future<void> logout() async {
    await ref.read(authRepositoryProvider).logout();
    state = const AuthState(status: AuthStatus.unauthenticated);
  }
}
