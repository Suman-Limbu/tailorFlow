import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, Scissors, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    phone?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate form fields client-side before dispatching registration request
  const validateForm = (): boolean => {
    const errors: typeof fieldErrors = {};

    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters long.';
    }

    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone.length < 6) {
      errors.phone = 'Valid phone number is required (at least 6 digits).';
    }

    const cleanEmail = email.trim();
    if (cleanEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail)) {
        errors.email = 'Please provide a valid email address.';
      }
    }

    if (!password || password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    }

    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      // Strictly omit any 'role' field - backend enforces customer role for public registration
      await register({
        full_name: fullName.trim(),
        phone: phone.trim(),
        password,
        email: email.trim() ? email.trim() : undefined,
      });

      // Redirect newly registered customer directly to the customer portal
      navigate('/customer', { replace: true });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Registration failed. Please check your information.';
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
          Customer Account Registration
        </p>
      </div>

      {/* Registration Card */}
      <Card className="w-full max-w-lg border-slate-200 shadow-sm">
        <CardHeader className="text-center pb-3">
          <CardTitle className="text-xl font-semibold text-slate-900">
            Create an Account
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm text-slate-500">
            Track your custom clothing orders, measurements, and status alerts
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4 pt-1">
            {/* Walk-in notice banner */}
            <div className="flex items-start gap-2.5 rounded-sm border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
              <span>
                <strong>Walk-in customers:</strong> Using the same phone number you gave at the tailoring shop will automatically connect your past orders to this account.
              </span>
            </div>

            {/* Error Alert */}
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-sm border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-800"
              >
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
                <span className="leading-snug">{errorMessage}</span>
              </div>
            )}

            {/* Full Name */}
            <Input
              id="fullName"
              name="fullName"
              type="text"
              label="Full Name"
              placeholder="e.g. Ramesh Shrestha"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldErrors.fullName) {
                  setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              error={fieldErrors.fullName}
              disabled={isSubmitting}
              autoComplete="name"
              autoFocus
            />

            {/* Phone & Email (Responsive 2-column grid on sm+) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                id="phone"
                name="phone"
                type="tel"
                label="Phone Number"
                placeholder="e.g. 9801234567"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) {
                    setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                  }
                }}
                error={fieldErrors.phone}
                disabled={isSubmitting}
                autoComplete="tel"
              />

              <Input
                id="email"
                name="email"
                type="email"
                label="Email (Optional)"
                placeholder="e.g. name@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                error={fieldErrors.email}
                disabled={isSubmitting}
                autoComplete="email"
              />
            </div>

            {/* Password Field */}
            <div className="w-full flex flex-col gap-1.5 text-left">
              <label htmlFor="password" className="text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  disabled={isSubmitting}
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  className={`w-full rounded-sm border bg-white px-3.5 py-2 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors border-slate-300 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                    fieldErrors.password ? 'border-rose-500 text-rose-900' : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="text-xs text-rose-600 font-medium">{fieldErrors.password}</p>
              )}
            </div>

            {/* Confirm Password Field */}
            <div className="w-full flex flex-col gap-1.5 text-left">
              <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Re-enter your password"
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
            >
              Create Customer Account
            </Button>

            <div className="text-center text-xs sm:text-sm text-slate-600">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-semibold text-indigo-600 hover:text-indigo-500 hover:underline"
              >
                Sign in
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>

      {/* Staff note */}
      <p className="mt-8 text-center text-xs text-slate-400 max-w-sm">
        Staff and tailor accounts are managed directly by shop administrators and cannot be self-registered.
      </p>
    </div>
  );
};
