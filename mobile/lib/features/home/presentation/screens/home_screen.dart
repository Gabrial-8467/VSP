import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/widgets/content_card.dart';
import '../../../../core/widgets/error_view.dart';
import '../../data/models/content_summary.dart';
import '../providers/home_provider.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final feedAsync = ref.watch(homeFeedProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(
          'CINÉ',
          style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                color: AppColors.primary,
                letterSpacing: 2,
              ),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.notifications_none_rounded),
            onPressed: () => context.push('/notifications'),
          ),
        ],
      ),
      body: feedAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => ErrorView(
          message: err.toString(),
          onRetry: () => ref.invalidate(homeFeedProvider),
        ),
        data: (feed) {
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(homeFeedProvider),
            child: ListView(
              padding: const EdgeInsets.only(bottom: AppSpacing.xl),
              children: [
                if (feed.heroItem != null) _HeroBanner(item: feed.heroItem!),
                if (feed.continueWatching.isNotEmpty)
                  _CarouselSection(
                    title: 'Continue Watching',
                    items: feed.continueWatching,
                  ),
                if (feed.trending.isNotEmpty)
                  _CarouselSection(
                    title: 'Trending Now',
                    items: feed.trending,
                  ),
                if (feed.forYou.isNotEmpty)
                  _CarouselSection(
                    title: 'Recommended For You',
                    items: feed.forYou,
                  ),
                if (feed.catalog.isNotEmpty)
                  _CarouselSection(
                    title: 'All Titles',
                    items: feed.catalog,
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _HeroBanner extends StatelessWidget {
  const _HeroBanner({required this.item});

  final ContentSummary item;

  @override
  Widget build(BuildContext context) {
    final imageUrl = item.backdropUrl ?? item.posterUrl;
    return GestureDetector(
      onTap: () => context.push('/content/${item.id}'),
      child: Container(
        height: 360,
        margin: const EdgeInsets.only(bottom: AppSpacing.lg),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (imageUrl != null && imageUrl.isNotEmpty)
              CachedNetworkImage(imageUrl: imageUrl, fit: BoxFit.cover)
            else
              Container(color: AppColors.surfaceElevated),
            Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.transparent,
                    Color(0xCC09090B),
                    AppColors.background,
                  ],
                ),
              ),
            ),
            Positioned(
              left: AppSpacing.md,
              right: AppSpacing.md,
              bottom: AppSpacing.md,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.title,
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  Row(
                    children: [
                      ElevatedButton.icon(
                        onPressed: () => context.push('/player/${item.id}'),
                        icon: const Icon(Icons.play_arrow_rounded),
                        label: const Text('Play'),
                        style: ElevatedButton.styleFrom(
                          minimumSize: const Size(120, 40),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      OutlinedButton.icon(
                        onPressed: () => context.push('/content/${item.id}'),
                        icon: const Icon(Icons.info_outline_rounded),
                        label: const Text('Details'),
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(120, 40),
                          foregroundColor: AppColors.textPrimary,
                          side: const BorderSide(color: AppColors.border),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CarouselSection extends StatelessWidget {
  const _CarouselSection({
    required this.title,
    required this.items,
  });

  final String title;
  final List<ContentSummary> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.sm,
          ),
          child: Text(
            title,
            style: Theme.of(context).textTheme.titleLarge,
          ),
        ),
        SizedBox(
          height: 224,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
            scrollDirection: Axis.horizontal,
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (context, index) {
              final item = items[index];
              return ContentCard(
                title: item.title,
                posterUrl: item.posterUrl,
                progress: item.progress,
                onTap: () => context.push('/content/${item.id}'),
              );
            },
          ),
        ),
      ],
    );
  }
}
