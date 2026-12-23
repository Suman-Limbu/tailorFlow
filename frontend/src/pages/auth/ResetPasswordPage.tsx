import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Scissors } from 'lucide-react';
import { resetPassword } from '@/api/auth.api';
import { useAuth } from '@/context/AuthContext';
import {
  validateResetPasswordForm,
  type ResetPasswordFieldErrors,
} from '@/utils/authValidation';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, logout } = useAuth();

  // Capture reset token once from query parameters
  const [token] = useState<string>(() => searchParams.get('token')?.trim() || '');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<ResetPasswordFieldErrors>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMissingToken = !token;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!token) {
      setErrorMessage('This password reset link is invalid or missing a token. Please request a new one.');
      return;
    }

    const errors = validateResetPasswordForm(newPassword, confirmPassword);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await resetPassword({
        token,
        newPassword,
        confirmPassword,
      });

      // Clear token from URL query string after consumption
      if (searchParams.has('token')) {
        setSearchParams({}, { replace: true });
      }

      // Clear any locally stored session since password reset invalidates existing JWTs
      if (isAuthenticated) {
        logout();
      }

      setSuccessMessage(
        response.message || 'Your password has been reset successfully. You can now sign in with your new password.'
      );
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'This password reset link is invalid or has expired. Please request a new one.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="flex flex-col items-center mb-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-indigo-600 text-white shadow-sm mb-3">
          <Scissors className="h-6 w-6 -rotate-45" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          TailorFlow
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Digital Tailoring Management System
        </p>
      </div>

      {/* Reset Password Card */}
      <Card className="w-full max-w-md border-slate-200 shadow-sm">
        <CardHeader className="text-center pb-4">
          <CardTitle className="text-xl font-semibold text-slate-900">
            Reset your password
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm text-slate-500">
            {successMessage
              ? 'Your account password has been updated'
              : 'Choose a strong new password for your TailorFlow account'}
          </CardDescription>
        </CardHeader>

        {successMessage ? (
          <>
            <CardContent className="space-y-4 pt-2">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-sm border border-emerald-200 bg-emerald-50 p-3.5 text-xs sm:text-sm text-emerald-900"
              >
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                <div className="space-y-1 text-left">
                  <p className="font-medium">Password updated</p>
                  <p className="leading-snug text-emerald-800">{successMessage}</p>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Link to="/login" className="w-full">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  className="w-full"
                >
                  Continue to Sign In
                </Button>
              </Link>
            </CardFooter>
          </>
        ) : isMissingToken ? (
          <>
            <CardContent className="space-y-4 pt-2">
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-sm border border-rose-200 bg-rose-50 p-3.5 text-xs sm:text-sm text-rose-800"
              >
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                <div className="space-y-1 text-left">
                  <p className="font-medium">Invalid reset link</p>
                  <p className="leading-snug">
                    This password reset link is missing a valid token. Please request a new password reset email.
                  </p>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Link to="/forgot-password" className="w-full">
                <Button type="button" variant="primary" size="md" className="w-full">
                  Request New Reset Link
                </Button>
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-indigo-600 hover:underline"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Sign In
              </Link>
            </CardFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-4 pt-2">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex flex-col gap-2 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-800"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
                    <span className="leading-snug">{errorMessage}</span>
                  </div>
                  <Link
                    to="/forgot-password"
                    className="self-start pl-7 text-xs font-semibold text-rose-900 underline hover:text-rose-700"
                  >
                    Request a new reset link
                  </Link>
                </div>
              )}

              {/* New Password */}
              <div className="w-full flex flex-col gap-1.5 text-left">
                <label htmlFor="newPassword" className="text-sm font-medium text-slate-700">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="newPassword"
                    name="newPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="At least 8 characters with letters & numbers"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (fieldErrors.newPassword) {
                        setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                      }
                    }}
                    disabled={isSubmitting}
                    autoComplete="new-password"
                    aria-invalid={Boolean(fieldErrors.newPassword)}
                    autoFocus
                    className={`w-full rounded-sm border bg-white px-3.5 py-2 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors border-slate-300 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                      fieldErrors.newPassword ? 'border-rose-500 text-rose-900' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.newPassword ? (
                  <p className="text-xs text-rose-600 font-medium">{fieldErrors.newPassword}</p>
                ) : (
                  <p className="text-xs text-slate-500">
                    Use at least 8 characters including both letters and numbers.
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div className="w-full flex flex-col gap-1.5 text-left">
                <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (fieldErrors.confirmPassword) {
                        setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                      }
                    }}
                    disabled={isSubmitting}
                    autoComplete="new-password"
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    className={`w-full rounded-sm border bg-white px-3.5 py-2 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors border-slate-300 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                      fieldErrors.confirmPassword ? 'border-rose-500 text-rose-900' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="text-xs text-rose-600 font-medium">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4 pt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full"
                isLoading={isSubmitting}
                disabled={isSubmitting}
                leftIcon={<KeyRound className="h-4 w-4" />}
              >
                Reset Password
              </Button>

              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-indigo-600 hover:underline"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Sign In
              </Link>
            </CardFooter>
          </form>
        )}
      </Card>

      {/* Security notice */}
      <p className="mt-8 text-center text-xs text-slate-400">
        TailorFlow Digital Tailoring Management System &bull; Secure Account Recovery
      </p>
    </div>
  );
};
