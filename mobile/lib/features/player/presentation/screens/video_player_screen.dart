import 'dart:async';
import 'package:chewie/chewie.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:video_player/video_player.dart';
import '../../../../core/constants/app_constants.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../profiles/presentation/providers/profile_provider.dart';
import '../../data/playback_repository.dart';

class VideoPlayerScreen extends ConsumerStatefulWidget {
  const VideoPlayerScreen({super.key, required this.contentId});

  final String contentId;

  @override
  ConsumerState<VideoPlayerScreen> createState() => _VideoPlayerScreenState();
}

class _VideoPlayerScreenState extends ConsumerState<VideoPlayerScreen> {
  late final PlaybackRepository _playbackRepo;
  VideoPlayerController? _videoController;
  ChewieController? _chewieController;
  Timer? _heartbeatTimer;
  Timer? _controlsTimer;
  String? _sessionId;
  String? _error;
  bool _isLoading = true;
  bool _showControls = true;
  double _playbackSpeed = 1.0;

  @override
  void initState() {
    super.initState();
    _playbackRepo = ref.read(playbackRepositoryProvider);
    SystemChrome.setPreferredOrientations([
      DeviceOrientation.landscapeLeft,
      DeviceOrientation.landscapeRight,
    ]);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    _initPlayback();
  }

  Future<void> _initPlayback() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    final profile = ref.read(activeProfileProvider);
    final res = await ref.read(playbackRepositoryProvider).createSession(
          contentId: widget.contentId,
          profileId: profile?.id,
        );

    if (!mounted) return;

    await res.when(
      success: (session) async {
        if (session.streamUrl.isEmpty) {
          setState(() {
            _error = 'No playable stream URL available for this title.';
            _isLoading = false;
          });
          return;
        }

        _sessionId = session.sessionId;
        final videoController = VideoPlayerController.networkUrl(
          Uri.parse(session.streamUrl),
        );

        try {
          await videoController.initialize();
          if (session.resumePositionSeconds > 0) {
            await videoController.seekTo(
              Duration(seconds: session.resumePositionSeconds),
            );
          }

          final chewieController = ChewieController(
            videoPlayerController: videoController,
            autoPlay: true,
            allowFullScreen: true,
          );

          _heartbeatTimer = Timer.periodic(
            AppConstants.playbackHeartbeatInterval,
            (_) {
              if (_sessionId != null && videoController.value.isPlaying) {
                ref.read(playbackRepositoryProvider).sendHeartbeat(
                      sessionId: _sessionId!,
                      positionSeconds:
                          videoController.value.position.inSeconds,
                    );
              }
            },
          );

          if (!mounted) {
            chewieController.dispose();
            await videoController.dispose();
            return;
          }

          setState(() {
            _videoController = videoController;
            _chewieController = chewieController;
            _isLoading = false;
          });
        } catch (e) {
          await videoController.dispose();
          if (mounted) {
            setState(() {
              _error = 'Failed to initialize video player.';
              _isLoading = false;
            });
          }
        }
      },
      failure: (err) async {
        setState(() {
          _error = err.message;
          _isLoading = false;
        });
      },
    );
  }

  @override
  void dispose() {
    _heartbeatTimer?.cancel();
    _controlsTimer?.cancel();
    if (_sessionId != null) {
      _playbackRepo.endSession(_sessionId!);
    }
    _chewieController?.dispose();
    _videoController?.dispose();
    SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    super.dispose();
  }

  void _toggleControls() {
    setState(() => _showControls = !_showControls);
    _controlsTimer?.cancel();
    if (_showControls) {
      _controlsTimer = Timer(const Duration(seconds: 3), () {
        if (mounted && (_videoController?.value.isPlaying ?? false)) {
          setState(() => _showControls = false);
        }
      });
    }
  }

  void _seekBy(Duration offset) {
    final vc = _videoController;
    if (vc == null) return;
    final target = vc.value.position + offset;
    final clamped = target < Duration.zero
        ? Duration.zero
        : (target > vc.value.duration ? vc.value.duration : target);
    vc.seekTo(clamped);
  }

  void _cycleSpeed() {
    const speeds = [1.0, 1.25, 1.5, 2.0];
    final next = speeds[(speeds.indexOf(_playbackSpeed) + 1) % speeds.length];
    _videoController?.setPlaybackSpeed(next);
    setState(() => _playbackSpeed = next);
  }

  String _formatDuration(Duration d) {
    final mins = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final secs = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    if (d.inHours > 0) {
      return '${d.inHours}:$mins:$secs';
    }
    return '$mins:$secs';
  }

  @override
  Widget build(BuildContext context) {
    final vc = _videoController;

    return Scaffold(
      backgroundColor: Colors.black,
      body: GestureDetector(
        onTap: _toggleControls,
        behavior: HitTestBehavior.opaque,
        child: Stack(
          alignment: Alignment.center,
          children: [
            if (_isLoading)
              const CircularProgressIndicator(color: Colors.red)
            else if (_error != null)
              ErrorView(message: _error!, onRetry: _initPlayback)
            else if (vc != null && vc.value.isInitialized)
              Center(
                child: AspectRatio(
                  aspectRatio: vc.value.aspectRatio,
                  child: VideoPlayer(vc),
                ),
              ),
            if (_showControls && vc != null && vc.value.isInitialized)
              Container(
                color: Colors.black45,
                child: SafeArea(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      // Top bar
                      Row(
                        children: [
                          IconButton(
                            icon: const Icon(
                              Icons.arrow_back_ios_new_rounded,
                              color: Colors.white,
                            ),
                            onPressed: () => Navigator.of(context).pop(),
                          ),
                          const Spacer(),
                          TextButton(
                            onPressed: _cycleSpeed,
                            child: Text(
                              '${_playbackSpeed}x',
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                      // Center transport controls
                      ValueListenableBuilder<VideoPlayerValue>(
                        valueListenable: vc,
                        builder: (context, value, _) {
                          return Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              IconButton(
                                iconSize: 36,
                                color: Colors.white,
                                icon: const Icon(Icons.replay_10_rounded),
                                onPressed: () =>
                                    _seekBy(const Duration(seconds: -10)),
                              ),
                              const SizedBox(width: 28),
                              IconButton(
                                iconSize: 56,
                                color: Colors.white,
                                icon: Icon(
                                  value.isPlaying
                                      ? Icons.pause_circle_filled_rounded
                                      : Icons.play_circle_filled_rounded,
                                ),
                                onPressed: () {
                                  if (value.isPlaying) {
                                    vc.pause();
                                  } else {
                                    vc.play();
                                  }
                                },
                              ),
                              const SizedBox(width: 28),
                              IconButton(
                                iconSize: 36,
                                color: Colors.white,
                                icon: const Icon(Icons.forward_10_rounded),
                                onPressed: () =>
                                    _seekBy(const Duration(seconds: 10)),
                              ),
                            ],
                          );
                        },
                      ),
                      // Bottom seek bar
                      ValueListenableBuilder<VideoPlayerValue>(
                        valueListenable: vc,
                        builder: (context, value, _) {
                          final maxMs =
                              value.duration.inMilliseconds.toDouble().clamp(
                                    1.0,
                                    double.infinity,
                                  );
                          final posMs = value.position.inMilliseconds
                              .toDouble()
                              .clamp(0.0, maxMs);
                          return Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 16,
                              vertical: 8,
                            ),
                            child: Row(
                              children: [
                                Text(
                                  _formatDuration(value.position),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 12,
                                  ),
                                ),
                                Expanded(
                                  child: Slider(
                                    value: posMs,
                                    max: maxMs,
                                    activeColor: Colors.red,
                                    inactiveColor: Colors.white24,
                                    onChanged: (v) => vc.seekTo(
                                      Duration(milliseconds: v.round()),
                                    ),
                                  ),
                                ),
                                Text(
                                  _formatDuration(value.duration),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
