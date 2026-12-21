import 'dart:async';
import 'package:chewie/chewie.dart';
import 'package:flutter/material.dart';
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
  VideoPlayerController? _videoController;
  ChewieController? _chewieController;
  Timer? _heartbeatTimer;
  String? _sessionId;
  String? _error;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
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
    if (_sessionId != null) {
      ref.read(playbackRepositoryProvider).endSession(_sessionId!);
    }
    _chewieController?.dispose();
    _videoController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(backgroundColor: Colors.transparent),
      body: Center(
        child: _isLoading
            ? const CircularProgressIndicator()
            : _error != null
                ? ErrorView(message: _error!, onRetry: _initPlayback)
                : _chewieController != null
                    ? Chewie(controller: _chewieController!)
                    : const SizedBox.shrink(),
      ),
    );
  }
}
