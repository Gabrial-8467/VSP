import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/account/presentation/screens/account_screen.dart';
import '../../features/account/presentation/screens/plans_screen.dart';
import '../../features/auth/presentation/providers/auth_provider.dart';
import '../../features/auth/presentation/screens/login_screen.dart';
import '../../features/auth/presentation/screens/register_screen.dart';
import '../../features/auth/presentation/screens/splash_screen.dart';
import '../../features/catalog/presentation/screens/content_detail_screen.dart';
import '../../features/catalog/presentation/screens/watchlist_screen.dart';
import '../../features/home/presentation/screens/home_screen.dart';
import '../../features/notifications/presentation/screens/notifications_screen.dart';
import '../../features/player/presentation/screens/video_player_screen.dart';
import '../../features/profiles/presentation/screens/profile_picker_screen.dart';
import '../../features/search/presentation/screens/search_screen.dart';

final appRouterProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authProvider);

  return GoRouter(
    initialLocation: '/splash',
    redirect: (context, state) {
      final loc = state.matchedLocation;
      final isSplash = loc == '/splash';
      final isAuthRoute = loc == '/login' || loc == '/register';

      if (authState.status == AuthStatus.unknown) {
        return isSplash ? null : '/splash';
      }
      if (authState.status == AuthStatus.unauthenticated && !isAuthRoute) {
        return '/login';
      }
      if (authState.status == AuthStatus.authenticated &&
          (isAuthRoute || isSplash)) {
        return '/profiles';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/splash',
        builder: (_, _) => const SplashScreen(),
      ),
      GoRoute(
        path: '/login',
        builder: (_, _) => const LoginScreen(),
      ),
      GoRoute(
        path: '/register',
        builder: (_, _) => const RegisterScreen(),
      ),
      GoRoute(
        path: '/profiles',
        builder: (_, _) => const ProfilePickerScreen(),
      ),
      ShellRoute(
        builder: (context, state, child) {
          final location = state.matchedLocation;
          final currentIndex = switch (location) {
            '/search' => 1,
            '/watchlist' => 2,
            '/account' => 3,
            _ => 0,
          };
          return Scaffold(
            body: child,
            bottomNavigationBar: BottomNavigationBar(
              currentIndex: currentIndex,
              onTap: (index) {
                switch (index) {
                  case 0:
                    context.go('/home');
                  case 1:
                    context.go('/search');
                  case 2:
                    context.go('/watchlist');
                  case 3:
                    context.go('/account');
                }
              },
              items: const [
                BottomNavigationBarItem(
                  icon: Icon(Icons.home_rounded),
                  label: 'Home',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.search_rounded),
                  label: 'Search',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.bookmark_rounded),
                  label: 'My List',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.person_rounded),
                  label: 'Account',
                ),
              ],
            ),
          );
        },
        routes: [
          GoRoute(path: '/home', builder: (_, _) => const HomeScreen()),
          GoRoute(path: '/search', builder: (_, _) => const SearchScreen()),
          GoRoute(
            path: '/watchlist',
            builder: (_, _) => const WatchlistScreen(),
          ),
          GoRoute(path: '/account', builder: (_, _) => const AccountScreen()),
        ],
      ),
      GoRoute(
        path: '/content/:id',
        builder: (_, state) => ContentDetailScreen(
          contentId: state.pathParameters['id']!,
        ),
      ),
      GoRoute(
        path: '/player/:contentId',
        builder: (_, state) => VideoPlayerScreen(
          contentId: state.pathParameters['contentId']!,
        ),
      ),
      GoRoute(
        path: '/plans',
        builder: (_, _) => const PlansScreen(),
      ),
      GoRoute(
        path: '/notifications',
        builder: (_, _) => const NotificationsScreen(),
      ),
    ],
  );
});
