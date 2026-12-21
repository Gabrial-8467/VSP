class ProfileModel {
  const ProfileModel({
    required this.id,
    required this.name,
    this.avatarUrl,
    this.isKids = false,
    this.hasPin = false,
  });

  final String id;
  final String name;
  final String? avatarUrl;
  final bool isKids;
  final bool hasPin;

  factory ProfileModel.fromJson(Map<String, dynamic> json) {
    return ProfileModel(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? 'Profile',
      avatarUrl: json['avatarUrl'] as String?,
      isKids: json['isKids'] as bool? ?? false,
      hasPin: json['hasPin'] as bool? ?? false,
    );
  }
}
