import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../profiles/presentation/providers/profile_provider.dart';
import '../../data/home_repository.dart';
import '../../data/models/content_summary.dart';

class HomeFeed {
  const HomeFeed({
    required this.trending,
    required this.forYou,
    required this.continueWatching,
    required this.catalog,
  });

  final List<ContentSummary> trending;
  final List<ContentSummary> forYou;
  final List<ContentSummary> continueWatching;
  final List<ContentSummary> catalog;

  ContentSummary? get heroItem =>
      trending.isNotEmpty ? trending.first : (catalog.isNotEmpty ? catalog.first : null);
}

final homeFeedProvider = FutureProvider<HomeFeed>((ref) async {
  final repo = ref.watch(homeRepositoryProvider);
  final profile = ref.watch(activeProfileProvider);
  final results = await Future.wait([
    repo.fetchTrending(),
    repo.fetchForYou(profileId: profile?.id),
    repo.fetchContinueWatching(profileId: profile?.id),
    repo.fetchCatalog(),
  ]);

  List<ContentSummary> extract(int index) {
    return results[index].when(
      success: (data) => data,
      failure: (_) => <ContentSummary>[],
    );
  }

  return HomeFeed(
    trending: extract(0),
    forYou: extract(1),
    continueWatching: extract(2),
    catalog: extract(3),
  );
});
