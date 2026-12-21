import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../home/data/models/content_summary.dart';
import '../../data/catalog_repository.dart';

final contentDetailProvider =
    FutureProvider.family<ContentSummary, String>((ref, contentId) async {
  final result =
      await ref.watch(catalogRepositoryProvider).getContentDetail(contentId);
  return result.when(
    success: (data) => data,
    failure: (err) => throw err,
  );
});

class ContentDetailScreen extends ConsumerWidget {
  const ContentDetailScreen({super.key, required this.contentId});

  final String contentId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detailAsync = ref.watch(contentDetailProvider(contentId));

    return Scaffold(
      appBar: AppBar(),
      body: detailAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => ErrorView(
          message: err.toString(),
          onRetry: () => ref.invalidate(contentDetailProvider(contentId)),
        ),
        data: (content) {
          final imageUrl = content.backdropUrl ?? content.posterUrl;
          return SingleChildScrollView(
            padding: const EdgeInsets.all(AppSpacing.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (imageUrl != null && imageUrl.isNotEmpty)
                  ClipRRect(
                    borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
                    child: CachedNetworkImage(
                      imageUrl: imageUrl,
                      height: 220,
                      width: double.infinity,
                      fit: BoxFit.cover,
                    ),
                  ),
                const SizedBox(height: AppSpacing.md),
                Text(
                  content.title,
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  '${content.type}${content.releaseYear != null ? ' • ${content.releaseYear}' : ''}',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                const SizedBox(height: AppSpacing.md),
                AppButton(
                  label: 'Play',
                  icon: Icons.play_arrow_rounded,
                  onPressed: () => context.push('/player/${content.id}'),
                ),
                const SizedBox(height: AppSpacing.sm),
                AppButton(
                  label: 'Add to My List',
                  icon: Icons.add_rounded,
                  isOutlined: true,
                  onPressed: () async {
                    final res = await ref
                        .read(catalogRepositoryProvider)
                        .addToWatchlist(content.id);
                    if (context.mounted) {
                      res.when(
                        success: (_) => ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Added to My List')),
                        ),
                        failure: (err) => ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(err.message),
                            backgroundColor: AppColors.error,
                          ),
                        ),
                      );
                    }
                  },
                ),
                if (content.synopsis != null && content.synopsis!.isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.lg),
                  Text(
                    content.synopsis!,
                    style: Theme.of(context).textTheme.bodyLarge,
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}
