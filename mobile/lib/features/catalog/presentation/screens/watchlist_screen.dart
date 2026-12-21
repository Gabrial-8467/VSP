import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/widgets/content_card.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../home/data/models/content_summary.dart';
import '../../../profiles/presentation/providers/profile_provider.dart';
import '../../data/catalog_repository.dart';

final watchlistProvider = FutureProvider<List<ContentSummary>>((ref) async {
  final profile = ref.watch(activeProfileProvider);
  final result = await ref
      .watch(catalogRepositoryProvider)
      .getWatchlist(profileId: profile?.id);
  return result.when(
    success: (data) => data,
    failure: (err) => throw err,
  );
});

class WatchlistScreen extends ConsumerWidget {
  const WatchlistScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final watchlistAsync = ref.watch(watchlistProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('My List')),
      body: watchlistAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => ErrorView(
          message: err.toString(),
          onRetry: () => ref.invalidate(watchlistProvider),
        ),
        data: (items) {
          if (items.isEmpty) {
            return const Center(child: Text('Your watchlist is empty.'));
          }
          return GridView.builder(
            padding: const EdgeInsets.all(AppSpacing.md),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 3,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: 0.58,
            ),
            itemCount: items.length,
            itemBuilder: (context, index) {
              final item = items[index];
              return ContentCard(
                title: item.title,
                posterUrl: item.posterUrl,
                onTap: () => context.push('/content/${item.id}'),
              );
            },
          );
        },
      ),
    );
  }
}
