'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Building2,
  Compass,
  ShieldAlert,
} from 'lucide-react';
import { useLoginMerchant } from '@/services/onboarding/hook';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const unauthorizedParam = searchParams.get('unauthorized');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [filledType, setFilledType] = useState<'admin' | 'business' | null>(null);

  const loginMutation = useLoginMerchant({
    onSuccess: (data) => {
      setErrorMessage(null);

      // Set cookies for Next.js proxy/middleware validation
      if (typeof window !== 'undefined') {
        document.cookie = `lm_token=${data.token}; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `lm_role=${data.user.role}; path=/; max-age=604800; SameSite=Lax`;
        localStorage.setItem('lm_token', data.token);
        localStorage.setItem('lm_role', data.user.role);
        localStorage.setItem('lm_user', JSON.stringify(data.user));
        if (data.merchant) {
          localStorage.setItem('lm_merchant', JSON.stringify(data.merchant));
        }
      }

      // Role-based redirection logic:
      // ADMIN / SUPERADMIN -> /admin
      // BUSINESS -> /dashboard
      const role = data.user.role?.toUpperCase();
      let destination = '/dashboard';

      if (role === 'ADMIN' || role === 'SUPERADMIN') {
        destination =
          redirectParam && !redirectParam.includes('/login') ? redirectParam : '/admin';
      } else {
        // Business role cannot access /admin
        destination =
          redirectParam && !redirectParam.startsWith('/admin') && !redirectParam.includes('/login')
            ? redirectParam
            : '/dashboard';
      }

      setTimeout(() => {
        router.push(destination);
        router.refresh();
      }, 300);
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Authentication failed. Please verify your credentials.';
      setErrorMessage(msg);
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your work email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    loginMutation.mutate({
      email: trimmedEmail,
      password,
    });
  };

  const handleFillDemo = (type: 'admin' | 'business') => {
    if (type === 'admin') {
      setEmail('admin@landmaka.io');
    } else {
      setEmail('business@apexlogistics.io');
    }
    setPassword('Password123#Secure');
    setFilledType(type);
    setErrorMessage(null);
    setTimeout(() => setFilledType(null), 2000);
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Brand Card */}
      <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-8 shadow-xl shadow-primary/5 transition-all">
        {/* Header inside card */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">
            Sign in to Landmaka
          </h1>
          <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed">
            Enter your credentials to access your workspace.
          </p>
        </div>

        {/* Unauthorized Notice Banner if redirected by proxy */}
        {unauthorizedParam === 'admin_only' && (
          <div className="mb-5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 flex items-start gap-2.5 text-xs animate-in fade-in duration-200">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">
              Administrator privileges are required to access Admin Mission Control. Please sign in with an admin account.
            </div>
          </div>
        )}

        {/* Quick-Fill Demo Switcher */}
        <div className="mb-6 bg-surface-container-low/70 border border-primary/20 rounded-xl p-3.5 transition-all hover:border-primary/40">
          <div className="text-[11px] font-semibold text-on-surface mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5 text-primary" />
              <span>Quick-Test Demo Accounts</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {/* Admin Demo Button */}
            <button
              type="button"
              onClick={() => handleFillDemo('admin')}
              className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                filledType === 'admin'
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-surface-container-lowest border-outline-variant/40 hover:border-primary/50 text-on-surface'
              }`}
            >
              <div className="text-[11px] font-semibold leading-tight">Admin Demo</div>
              <div className="text-[10px] opacity-70 font-mono-sm mt-0.5 truncate">
                admin@landmaka.io
              </div>
            </button>

            {/* Business Demo Button */}
            <button
              type="button"
              onClick={() => handleFillDemo('business')}
              className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                filledType === 'business'
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-surface-container-lowest border-outline-variant/40 hover:border-primary/50 text-on-surface'
              }`}
            >
              <div className="text-[11px] font-semibold leading-tight">Business Demo</div>
              <div className="text-[10px] opacity-70 font-mono-sm mt-0.5 truncate">
                business@apexlogistics.io
              </div>
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mb-5 p-3.5 rounded-xl bg-error-container/40 border border-error/30 text-on-error-container flex items-start gap-3 text-xs animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{errorMessage}</div>
          </div>
        )}

        {/* Success Alert */}
        {loginMutation.isSuccess && (
          <div className="mb-5 p-3.5 rounded-xl bg-tertiary-container/30 border border-tertiary/30 text-on-tertiary-container flex items-center gap-3 text-xs">
            <CheckCircle2 className="w-4 h-4 text-tertiary shrink-0" />
            <div className="font-medium">
              Authenticated successfully! Redirecting...
            </div>
          </div>
        )}

        {/* Info / Reset Alert */}
        {infoNotice && (
          <div className="mb-5 p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 flex items-start gap-3 text-xs animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{infoNotice}</div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email Field */}
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-on-surface mb-1.5"
            >
              Work Email Address
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-on-surface-variant">
                <Mail className="w-4 h-4" />
              </div>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full pl-9 pr-3 py-2.5 bg-surface-container-low border border-outline-variant/40 rounded-xl text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all font-sans"
              />
            </div>
          </div>

          {/* Password Field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-password"
                className="text-xs font-medium text-on-surface"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() =>
                  setInfoNotice(
                    'For security during the pilot phase, password reset requests are handled via operations@landmaka.io.'
                  )
                }
                className="text-[11px] text-primary hover:underline font-medium cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-on-surface-variant">
                <Lock className="w-4 h-4" />
              </div>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-9 pr-10 py-2.5 bg-surface-container-low border border-outline-variant/40 rounded-xl text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all font-sans"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Session Remember */}
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 text-primary rounded border-outline-variant/60 focus:ring-primary/30"
              />
              <span className="text-xs text-on-surface-variant font-medium">
                Keep me signed in
              </span>
            </label>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loginMutation.isPending || loginMutation.isSuccess}
            className="w-full mt-2 py-2.5 px-4 bg-primary hover:bg-primary/90 active:bg-primary/95 text-on-primary text-xs font-semibold rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed group cursor-pointer"
          >
            {loginMutation.isPending ? (
              <>
                <div className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin"></div>
                <span>Verifying...</span>
              </>
            ) : loginMutation.isSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-on-primary" />
                <span>Redirecting...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-outline-variant/30"></div>
          </div>
          <div className="relative flex justify-center text-[10px] uppercase font-mono-sm">
            <span className="bg-surface-container-lowest px-2 text-on-surface-variant/70">
              New to Landmaka?
            </span>
          </div>
        </div>

        {/* Onboarding Link */}
        <div className="text-center">
          <Link
            href="/onboarding"
            className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl border border-outline-variant/40 hover:bg-surface-container-low text-xs font-medium text-on-surface transition-colors"
          >
            <Building2 className="w-3.5 h-3.5 text-primary" />
            <span>Register & Provision Workspace</span>
            <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant ml-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col justify-between selection:bg-primary/20 selection:text-primary">
      {/* Top Minimal Navigation Bar */}
      <header className="h-16 px-6 sm:px-10 flex items-center justify-between border-b border-outline-variant/30 bg-surface-container-lowest/80 backdrop-blur-md sticky top-0 z-50">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center text-on-primary shadow-xs group-hover:scale-105 transition-transform">
            <Compass className="w-4 h-4" />
          </div>
          <span className="font-headline-sm text-base text-on-surface font-semibold tracking-tight">
            Landmaka
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/onboarding"
            className="text-xs font-medium text-primary hover:text-primary/80 transition-colors flex items-center gap-1"
          >
            <span>Register Workspace</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <div className="h-4 w-px bg-outline-variant/40"></div>
          <Link
            href="/dashboard"
            className="px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-xs font-medium text-on-surface border border-outline-variant/30 transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </header>

      {/* Main Login Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12 relative overflow-hidden">
        <Suspense
          fallback={
            <div className="w-full max-w-md mx-auto p-12 text-center">
              <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-xs text-on-surface-variant">
                Loading...
              </p>
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </main>

      {/* Clean Global Footer */}
      <footer className="h-14 px-6 sm:px-10 border-t border-outline-variant/30 bg-surface-container-lowest/60 flex items-center justify-between text-xs text-on-surface-variant">
        <div>© 2026 Landmaka Delivery Infrastructure Ltd.</div>
        <div className="flex items-center gap-4">
          <Link href="/onboarding" className="hover:text-on-surface transition-colors">
            Register
          </Link>
          <Link href="/dashboard" className="hover:text-on-surface transition-colors">
            Dashboard
          </Link>
        </div>
      </footer>
    </div>
  );
}
