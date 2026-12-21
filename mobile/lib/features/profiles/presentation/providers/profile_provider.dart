import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/storage/secure_storage_service.dart';
import '../../data/models/profile_model.dart';
import '../../data/profile_repository.dart';

class ActiveProfileNotifier extends Notifier<ProfileModel?> {
  @override
  ProfileModel? build() => null;

  void setProfile(ProfileModel? profile) => state = profile;
}

final activeProfileProvider =
    NotifierProvider<ActiveProfileNotifier, ProfileModel?>(
  ActiveProfileNotifier.new,
);

final profilesProvider = FutureProvider<List<ProfileModel>>((ref) async {
  final result = await ref.watch(profileRepositoryProvider).listProfiles();
  return result.when(
    success: (data) => data,
    failure: (err) => throw err,
  );
});

Future<void> selectActiveProfile(WidgetRef ref, ProfileModel profile) async {
  await ref.read(secureStorageProvider).saveActiveProfileId(profile.id);
  ref.read(activeProfileProvider.notifier).setProfile(profile);
}
