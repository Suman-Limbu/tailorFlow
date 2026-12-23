import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail, Scissors } from 'lucide-react';
import { forgotPassword } from '@/api/auth.api';
import { validateForgotPasswordEmail } from '@/utils/authValidation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';

const DEFAULT_SUCCESS_MESSAGE =
  'If an account with that email address exists, we have sent instructions to reset your password.';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const validationError = validateForgotPasswordEmail(email);
    if (validationError) {
      setFieldError(validationError);
      return;
    }

    setFieldError(undefined);
    setIsSubmitting(true);

    try {
      const response = await forgotPassword({ email: email.trim().toLowerCase() });
      setSuccessMessage(response.message || DEFAULT_SUCCESS_MESSAGE);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to process your request right now. Please try again later.';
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

      {/* Forgot Password Card */}
      <Card className="w-full max-w-md border-slate-200 shadow-sm">
        <CardHeader className="text-center pb-4">
          <CardTitle className="text-xl font-semibold text-slate-900">
            Forgot password?
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm text-slate-500">
            Enter your registered email address and we will send you a link to reset your password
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
                  <p className="font-medium">Check your email</p>
                  <p className="leading-snug text-emerald-800">{successMessage}</p>
                </div>
              </div>
              <p className="text-xs text-slate-500 text-center leading-relaxed">
                Did not receive an email? Check your spam folder or try again in a few minutes.
              </p>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Link to="/login" className="w-full">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  className="w-full"
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                >
                  Back to Sign In
                </Button>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSuccessMessage(null);
                  setErrorMessage(null);
                }}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-500 hover:underline cursor-pointer"
              >
                Try a different email address
              </button>
            </CardFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-4 pt-2">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-800"
                >
                  <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
                  <span className="leading-snug">{errorMessage}</span>
                </div>
              )}

              <Input
                id="email"
                name="email"
                type="email"
                label="Email Address"
                placeholder="e.g. name@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldError) {
                    setFieldError(undefined);
                  }
                }}
                error={fieldError}
                disabled={isSubmitting}
                autoComplete="email"
                autoFocus
              />
            </CardContent>

            <CardFooter className="flex flex-col gap-4 pt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full"
                isLoading={isSubmitting}
                disabled={isSubmitting}
                leftIcon={<Mail className="h-4 w-4" />}
              >
                Send Reset Link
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
