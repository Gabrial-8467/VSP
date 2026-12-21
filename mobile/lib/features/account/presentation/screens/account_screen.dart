import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../../profiles/presentation/providers/profile_provider.dart';

class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final activeProfile = ref.watch(activeProfileProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Account')),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          ListTile(
            tileColor: AppColors.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
              side: const BorderSide(color: AppColors.border),
            ),
            leading: const CircleAvatar(
              backgroundColor: AppColors.primary,
              child: Icon(Icons.person_rounded, color: Colors.white),
            ),
            title: Text(activeProfile?.name ?? 'Active Profile'),
            subtitle: Text(
              activeProfile?.isKids == true ? 'Kids Profile' : 'Standard Profile',
            ),
            trailing: TextButton(
              onPressed: () => context.go('/profiles'),
              child: const Text('Switch'),
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          ListTile(
            leading: const Icon(Icons.workspace_premium_rounded),
            title: const Text('Subscription Plans'),
            trailing: const Icon(Icons.chevron_right_rounded),
            onTap: () => context.push('/plans'),
          ),
          const Divider(color: AppColors.border),
          const SizedBox(height: AppSpacing.lg),
          AppButton(
            label: 'Sign Out',
            isOutlined: true,
            onPressed: () async {
              await ref.read(authProvider.notifier).logout();
              if (context.mounted) context.go('/login');
            },
          ),
        ],
      ),
    );
  }
}
