const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ResetPasswordFieldErrors {
  newPassword?: string;
  confirmPassword?: string;
}

export function validateForgotPasswordEmail(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return undefined;
}

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function validateResetPasswordForm(
  newPassword: string,
  confirmPassword: string
): ResetPasswordFieldErrors {
  const errors: ResetPasswordFieldErrors = {};

  if (!newPassword) {
    errors.newPassword = 'New password is required.';
  } else if (newPassword.length < 8) {
    errors.newPassword = 'Password must be at least 8 characters long.';
  } else if (getUtf8ByteLength(newPassword) > 72) {
    errors.newPassword = 'Password must not exceed 72 bytes.';
  } else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    errors.newPassword = 'Password must contain at least one letter and one number.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your new password.';
  } else if (newPassword !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
