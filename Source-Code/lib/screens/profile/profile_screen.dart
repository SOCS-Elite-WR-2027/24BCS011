import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../constants/app_constants.dart';
import '../../providers/auth_provider.dart';
import '../../providers/navigation_provider.dart';
import '../../providers/theme_provider.dart';
import '../../routing/app_routes.dart';
import '../../themes/app_colors.dart';
import '../../themes/app_spacing.dart';
import '../../themes/theme_extensions.dart';
import '../../widgets/common/app_button.dart';
import '../../widgets/common/app_card.dart';
import '../../widgets/common/app_dialog.dart';
import '../../widgets/common/responsive_layout.dart';
import '../../widgets/common/status_badge.dart';

/// Profile tab combining user account info, settings shortcuts, and logout.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    final themeMode = ref.watch(themeModeProvider);
    final units = ref.watch(unitPreferencesProvider);
    final user = auth.user;

    final displayName =
        (user?.name.isNotEmpty ?? false) ? user!.name : 'TyreTrack Driver';
    final initials = displayName
        .trim()
        .split(RegExp(r'\s+'))
        .take(2)
        .map((w) => w.isNotEmpty ? w[0].toUpperCase() : '')
        .join();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Profile'),
        actions: [
          IconButton(
            tooltip: 'App Settings',
            icon: const Icon(Icons.tune_rounded),
            onPressed: () => context.push(AppRoutes.settings),
          ),
          const SizedBox(width: AppSpacing.xs),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          child: ResponsiveContainer(
            maxWidth: 720,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AppHeroCard(
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 30,
                        backgroundColor: AppColors.navy700,
                        child: Text(
                          initials.isEmpty ? 'T' : initials,
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: AppColors.green400,
                          ),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.lg),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              displayName,
                              style: context.textTheme.titleLarge?.copyWith(
                                color: AppColors.white,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            if (user?.email.isNotEmpty ?? false)
                              Text(
                                user!.email,
                                style: const TextStyle(
                                  color: AppColors.slate300,
                                  fontSize: 13,
                                ),
                              ),
                            const SizedBox(height: AppSpacing.xs),
                            StatusBadge(
                              label: (user?.isVerified ?? false)
                                  ? 'VERIFIED ACCOUNT'
                                  : 'UNVERIFIED EMAIL',
                              tone: (user?.isVerified ?? false)
                                  ? BadgeTone.optimal
                                  : BadgeTone.caution,
                              compact: true,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.xl),
                Text('Preferences', style: context.textTheme.titleMedium),
                const SizedBox(height: AppSpacing.sm),
                AppCard(
                  child: Column(
                    children: [
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(
                          Icons.dark_mode_outlined,
                          color: AppColors.green500,
                        ),
                        title: const Text('Theme Mode'),
                        subtitle: Text(themeMode.name.toUpperCase()),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(AppRoutes.settings),
                      ),
                      const Divider(),
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(
                          Icons.speed_rounded,
                          color: AppColors.green500,
                        ),
                        title: const Text('Measurement Units'),
                        subtitle: Text(
                          '${units.pressureUnit} • ${units.distanceUnit}',
                        ),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(AppRoutes.settings),
                      ),
                      const Divider(),
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(
                          Icons.notifications_outlined,
                          color: AppColors.green500,
                        ),
                        title: const Text('Alerts & Notifications'),
                        subtitle: const Text('View active tyre safety alerts'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(AppRoutes.alerts),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.xl),
                Text('Account Management', style: context.textTheme.titleMedium),
                const SizedBox(height: AppSpacing.sm),
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (!(user?.isVerified ?? false) && user != null) ...[
                        AppButton(
                          label: 'Verify Email Address',
                          icon: Icons.mark_email_read_outlined,
                          variant: AppButtonVariant.outlined,
                          fullWidth: true,
                          onPressed: () => context.push(
                            AppRoutes.verifyEmail,
                            extra: {'email': user.email},
                          ),
                        ),
                        const SizedBox(height: AppSpacing.sm),
                      ],
                      AppButton(
                        label: 'Reset Password',
                        icon: Icons.lock_reset_rounded,
                        variant: AppButtonVariant.outlined,
                        fullWidth: true,
                        onPressed: () => context.push(AppRoutes.forgotPassword),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      AppButton(
                        label: 'Log Out',
                        icon: Icons.logout_rounded,
                        variant: AppButtonVariant.danger,
                        fullWidth: true,
                        onPressed: () async {
                          final ok = await AppDialog.confirm(
                            context,
                            title: 'Log out of TyreTrack?',
                            message:
                                'Your secure session tokens will be cleared from this device.',
                            confirmLabel: 'Log Out',
                            isDestructive: true,
                            icon: Icons.logout_rounded,
                          );
                          if (!ok || !context.mounted) return;
                          await ref.read(authProvider.notifier).logout();
                          if (context.mounted) context.go(AppRoutes.login);
                        },
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                Center(
                  child: Text(
                    '${AppConstants.appName} v${AppConstants.appVersion}',
                    style: context.textTheme.labelSmall,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
