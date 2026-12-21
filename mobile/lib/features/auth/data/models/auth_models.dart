class AuthTokens {
  const AuthTokens({
    required this.accessToken,
    required this.refreshToken,
  });

  final String accessToken;
  final String refreshToken;

  factory AuthTokens.fromJson(Map<String, dynamic> json) {
    final tokenMap = json['tokens'] as Map<String, dynamic>? ?? json;
    return AuthTokens(
      accessToken: tokenMap['accessToken'] as String? ?? '',
      refreshToken: tokenMap['refreshToken'] as String? ?? '',
    );
  }
}

class UserModel {
  const UserModel({
    required this.id,
    required this.email,
    this.role = 'USER',
    this.isVerified = false,
  });

  final String id;
  final String email;
  final String role;
  final bool isVerified;

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id'] as String? ?? '',
      email: json['email'] as String? ?? '',
      role: json['role'] as String? ?? 'USER',
      isVerified: json['isVerified'] as bool? ?? false,
    );
  }
}
