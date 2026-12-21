class ContentSummary {
  const ContentSummary({
    required this.id,
    required this.title,
    required this.type,
    this.posterUrl,
    this.backdropUrl,
    this.synopsis,
    this.releaseYear,
    this.progress,
  });

  final String id;
  final String title;
  final String type; // MOVIE | SERIES
  final String? posterUrl;
  final String? backdropUrl;
  final String? synopsis;
  final int? releaseYear;
  final double? progress;

  factory ContentSummary.fromJson(Map<String, dynamic> json) {
    return ContentSummary(
      id: json['id'] as String? ?? json['contentId'] as String? ?? '',
      title: json['title'] as String? ?? 'Untitled',
      type: json['type'] as String? ?? 'MOVIE',
      posterUrl: json['posterUrl'] as String?,
      backdropUrl: json['backdropUrl'] as String?,
      synopsis: json['synopsis'] as String?,
      releaseYear: json['releaseYear'] as int?,
      progress: (json['progress'] as num?)?.toDouble(),
    );
  }
}
