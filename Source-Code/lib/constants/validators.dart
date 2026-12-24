/// Shared form validation rules matching the backend Zod authentication schema.
abstract final class Validators {
  static final RegExp _emailRegex = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');
  static final RegExp _phoneRegex = RegExp(r'^\+?[0-9\-\s()]{7,20}$');
  static final RegExp _hasLetterAndDigit = RegExp(r'^(?=.*[A-Za-z])(?=.*\d).+$');

  static String? name(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.length < 2) {
      return 'Name must be at least 2 characters.';
    }
    if (trimmed.length > 80) {
      return 'Name must be 80 characters or fewer.';
    }
    return null;
  }

  static String? email(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) {
      return 'Email address is required.';
    }
    if (!_emailRegex.hasMatch(trimmed)) {
      return 'Enter a valid email address.';
    }
    return null;
  }

  static String? phoneNumber(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) {
      return 'Mobile number is required.';
    }
    if (!_phoneRegex.hasMatch(trimmed)) {
      return 'Enter a valid mobile number (7–20 digits).';
    }
    return null;
  }

  static String? loginPassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'Password is required.';
    }
    return null;
  }

  static String? strongPassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'Password is required.';
    }
    if (value.length < 8) {
      return 'Password must be at least 8 characters.';
    }
    if (!_hasLetterAndDigit.hasMatch(value)) {
      return 'Include at least one letter and one number.';
    }
    return null;
  }

  static String? confirmPassword(String? value, String original) {
    if (value == null || value.isEmpty) {
      return 'Please confirm your password.';
    }
    if (value != original) {
      return 'Passwords do not match.';
    }
    return null;
  }

  static String? resetToken(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.length < 16) {
      return 'Enter a valid password reset token.';
    }
    return null;
  }
}
