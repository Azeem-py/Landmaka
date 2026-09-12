'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  MapPin,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Smartphone,
  Mail,
  CheckCircle2,
  Lock,
  Zap,
} from 'lucide-react';
import { customerService } from '@/services/customer';

export default function CustomerLiteAuthPage() {
  const router = useRouter();

  // Auth form state
  const [authMode, setAuthMode] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [step, setStep] = useState<'input' | 'otp'>('input');
  const [otpCode, setOtpCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [demoBanner, setDemoBanner] = useState<string | null>(null);

  // Check if customer is already logged in
  useEffect(() => {
    const token = localStorage.getItem('lm_customer_token');
    if (token) {
      router.push('/lite/dashboard');
    }
  }, [router]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    const identifier = authMode === 'phone' ? phone : email;
    if (!identifier.trim()) {
      setErrorMessage(`Please enter your ${authMode === 'phone' ? 'phone number' : 'email address'}.`);
      setIsLoading(false);
      return;
    }

    try {
      const res = await customerService.requestOtp(identifier, fullName);
      setStep('otp');
      setDemoBanner(`Demo Mode: Test verification code is ${res.code || '123456'}`);
      setOtpCode(res.code || '123456');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to send verification code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    const identifier = authMode === 'phone' ? phone : email;
    try {
      await customerService.verifyOtp(identifier, otpCode, fullName);
      router.push('/lite/dashboard');
    } catch (err: any) {
      setErrorMessage(err.message || 'Invalid code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white">
      {/* Header */}
      <header className="border-b border-slate-900 px-6 py-4 flex items-center justify-between max-w-4xl mx-auto w-full">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <MapPin className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-black tracking-tight text-lg text-white">Landmaka</span>
            <span className="ml-1.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 rounded-md border border-emerald-500/30">
              Lite
            </span>
          </div>
        </div>
        <a
          href="/login"
          className="text-xs text-slate-400 hover:text-slate-200 transition-colors"
        >
          Business Portal &rarr;
        </a>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">
          {/* Hero Banner */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Zero Rider Calls &bull; 1-Click Delivery</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug">
              Save your address once. <br className="hidden sm:block" />
              <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
                Deliver everywhere with ease.
              </span>
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-2.5 leading-relaxed">
              Never waste 10 minutes giving phone directions to delivery riders again.
              Your gate, landmark & flat pin stored securely on your phone.
            </p>
          </div>

          {/* Card Container */}
          <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-2xl shadow-emerald-950/20">
            {errorMessage && (
              <div className="bg-rose-500/10 border border-rose-500/30 p-3 rounded-xl text-xs text-rose-300 mb-4 flex items-center gap-2">
                <span>{errorMessage}</span>
              </div>
            )}

            {demoBanner && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 p-3 rounded-xl text-xs text-emerald-300 mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>{demoBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOtpCode('123456')}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-2 py-1 rounded text-[11px] ml-2"
                >
                  Autofill
                </button>
              </div>
            )}

            {step === 'input' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                {/* Mode Selector */}
                <div className="grid grid-cols-2 p-1 bg-slate-950/80 border border-slate-800 rounded-xl text-xs font-semibold text-slate-400">
                  <button
                    type="button"
                    onClick={() => setAuthMode('phone')}
                    className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                      authMode === 'phone'
                        ? 'bg-slate-800 text-white shadow-sm'
                        : 'hover:text-slate-200'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Phone (Preferred)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('email')}
                    className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                      authMode === 'email'
                        ? 'bg-slate-800 text-white shadow-sm'
                        : 'hover:text-slate-200'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </button>
                </div>

                {/* Name Field */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Your Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Adebayo Kolawole"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                </div>

                {/* Primary Identifier */}
                {authMode === 'phone' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Phone Number *
                    </label>
                    <div className="flex gap-2">
                      <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-300 font-mono">
                        <span>🇳🇬</span>
                        <span>+234</span>
                      </div>
                      <input
                        type="tel"
                        required
                        placeholder="801 234 5678"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-mono"
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Local 080... or full +234 numbers supported
                    </span>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="adebayo@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 text-sm mt-2 disabled:opacity-50"
                >
                  {isLoading ? (
                    <span>Sending Code...</span>
                  ) : (
                    <>
                      <span>Continue with Passwordless Code</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="text-center pb-2">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto mb-2">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-white">Enter Verification Code</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Sent to{' '}
                    <span className="text-slate-200 font-mono">
                      {authMode === 'phone' ? phone : email}
                    </span>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5 text-center">
                    6-Digit Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-center text-xl tracking-[0.4em] font-mono text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  {isLoading ? 'Verifying...' : 'Verify & Open My Delivery Profile'}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('input')}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    &larr; Change number
                  </button>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="text-emerald-400 hover:underline"
                  >
                    Resend Code
                  </button>
                </div>
              </form>
            )}

            {/* Privacy note */}
            <div className="mt-6 pt-5 border-t border-slate-800/80 flex items-start gap-2.5 text-slate-500 text-[11px] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-500/80 flex-shrink-0 mt-0.5" />
              <span>
                Your phone number is your universal delivery identity. You maintain 100% control
                over which businesses can access your location, and can revoke consent at any moment.
              </span>
            </div>
          </div>

          {/* Social Proof / Benefit cards */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-6 text-center">
            <div className="bg-slate-900/50 border border-slate-800/60 p-3 rounded-xl">
              <span className="text-emerald-400 font-extrabold text-sm block">1-Click</span>
              <span className="text-[10px] text-slate-400">Merchant Checkout</span>
            </div>
            <div className="bg-slate-900/50 border border-slate-800/60 p-3 rounded-xl">
              <span className="text-emerald-400 font-extrabold text-sm block">100%</span>
              <span className="text-[10px] text-slate-400">Consent Control</span>
            </div>
            <div className="bg-slate-900/50 border border-slate-800/60 p-3 rounded-xl">
              <span className="text-emerald-400 font-extrabold text-sm block">Zero</span>
              <span className="text-[10px] text-slate-400">Lost Riders</span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-4 px-6 text-center text-[11px] text-slate-500">
        &copy; {new Date().getFullYear()} Landmaka Infrastructure &bull; Nigerian Logistics & Delivery Identity
      </footer>
    </div>
  );
}
