import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/constants/app_constants.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/widgets/content_card.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../catalog/data/catalog_repository.dart';
import '../../../home/data/models/content_summary.dart';

class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({super.key});

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> {
  final _controller = TextEditingController();
  Timer? _debounce;
  List<ContentSummary> _results = [];
  bool _isLoading = false;
  String? _error;

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _onQueryChanged(String query) {
    _debounce?.cancel();
    if (query.trim().isEmpty) {
      setState(() {
        _results = [];
        _error = null;
        _isLoading = false;
      });
      return;
    }

    _debounce = Timer(AppConstants.searchDebounce, () async {
      setState(() {
        _isLoading = true;
        _error = null;
      });
      final res = await ref.read(catalogRepositoryProvider).search(query);
      if (!mounted) return;
      res.when(
        success: (items) => setState(() {
          _results = items;
          _isLoading = false;
        }),
        failure: (err) => setState(() {
          _error = err.message;
          _isLoading = false;
        }),
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Search')),
      body: Padding(
        padding: const EdgeInsets.all(AppSpacing.md),
        child: Column(
          children: [
            TextField(
              controller: _controller,
              onChanged: _onQueryChanged,
              decoration: const InputDecoration(
                hintText: 'Movies, series, genres...',
                prefixIcon: Icon(Icons.search_rounded),
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator())
                  : _error != null
                      ? ErrorView(
                          message: _error!,
                          onRetry: () => _onQueryChanged(_controller.text),
                        )
                      : _results.isEmpty
                          ? const Center(
                              child: Text('Search for movies and TV shows'),
                            )
                          : GridView.builder(
                              gridDelegate:
                                  const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 3,
                                crossAxisSpacing: 12,
                                mainAxisSpacing: 12,
                                childAspectRatio: 0.58,
                              ),
                              itemCount: _results.length,
                              itemBuilder: (context, index) {
                                final item = _results[index];
                                return ContentCard(
                                  title: item.title,
                                  posterUrl: item.posterUrl,
                                  onTap: () =>
                                      context.push('/content/${item.id}'),
                                );
                              },
                            ),
            ),
          ],
        ),
      ),
    );
  }
}
