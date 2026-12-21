import 'package:flutter/material.dart';

/// CINÉ Design System color tokens.
/// Dark-first OTT palette with high-contrast surfaces and crimson brand accent.
class AppColors {
  AppColors._();

  // Backgrounds & Surfaces
  static const Color background = Color(0xFF09090B);
  static const Color surface = Color(0xFF141418);
  static const Color surfaceElevated = Color(0xFF1E1E24);
  static const Color border = Color(0xFF27272A);

  // Brand
  static const Color primary = Color(0xFFE50914);
  static const Color primaryPressed = Color(0xFFB20710);
  static const Color accentGold = Color(0xFFF5C518);

  // Text
  static const Color textPrimary = Color(0xFFFAFAFA);
  static const Color textSecondary = Color(0xFFA1A1AA);
  static const Color textMuted = Color(0xFF71717A);

  // Semantic
  static const Color success = Color(0xFF16A34A);
  static const Color warning = Color(0xFFF59E0B);
  static const Color error = Color(0xFFEF4444);
}
