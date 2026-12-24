import 'package:flutter/widgets.dart';

import '../constants/app_constants.dart';
import '../themes/app_spacing.dart';

/// Android screen size buckets aligned with Material 3 window size classes.
enum ScreenSizeClass { compact, medium, expanded }

/// Responsive layout utility for phones, large phones/foldables, and tablets.
abstract final class Responsive {
  static ScreenSizeClass sizeClassForWidth(double width) {
    if (width <= AppConstants.compactMaxWidth) return ScreenSizeClass.compact;
    if (width <= AppConstants.mediumMaxWidth) return ScreenSizeClass.medium;
    return ScreenSizeClass.expanded;
  }

  static ScreenSizeClass of(BuildContext context) {
    return sizeClassForWidth(MediaQuery.sizeOf(context).width);
  }

  static bool isCompact(BuildContext context) =>
      of(context) == ScreenSizeClass.compact;

  static bool isMedium(BuildContext context) =>
      of(context) == ScreenSizeClass.medium;

  static bool isExpanded(BuildContext context) =>
      of(context) == ScreenSizeClass.expanded;

  static EdgeInsets screenPadding(BuildContext context) {
    return isCompact(context)
        ? AppSpacing.screenPaddingCompact
        : AppSpacing.screenPaddingExpanded;
  }

  static int gridColumns(BuildContext context) {
    return switch (of(context)) {
      ScreenSizeClass.compact => 1,
      ScreenSizeClass.medium => 2,
      ScreenSizeClass.expanded => 3,
    };
  }

  static int metricColumns(BuildContext context) {
    return switch (of(context)) {
      ScreenSizeClass.compact => 2,
      ScreenSizeClass.medium => 2,
      ScreenSizeClass.expanded => 4,
    };
  }
}
