'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  MapPin,
  ShieldCheck,
  Building2,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Navigation,
  Compass,
  Lock,
} from 'lucide-react';
import { customerService, PendingConsentDetails } from '@/services/customer';

function ConsentSigningContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [consentDetails, setConsentDetails] = useState<PendingConsentDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [label, setLabel] = useState('Home');
  const [landmark, setLandmark] = useState('');
  const [gate, setGate] = useState('');
  const [unit, setUnit] = useState('');
  const [notes, setNotes] = useState('');
  const [lat, setLat] = useState('6.4474');
  const [lng, setLng] = useState('3.4842');

  const [isSigning, setIsSigning] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing consent invitation token.');
      setIsLoading(false);
      return;
    }

    const fetchDetails = async () => {
      try {
        const data = await customerService.getConsentDetails(token);
        setConsentDetails(data);
        if (data.customer?.fullName) setFullName(data.customer.fullName);
        if (data.customerLocation) {
          setLandmark(data.customerLocation.landmarkText || '');
          setGate(data.customerLocation.gateDescription || '');
          setUnit(data.customerLocation.unitPath || '');
          setNotes(data.customerLocation.deliveryNotes || '');
          setLat(data.customerLocation.latitude?.toString() || '6.4474');
          setLng(data.customerLocation.longitude?.toString() || '3.4842');
        }
      } catch (err: any) {
        setError(err.message || 'Consent invitation expired or invalid.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetails();
  }, [token]);

  const handleSignConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!landmark.trim()) {
      alert('Please enter your nearest landmark or junction.');
      return;
    }

    setIsSigning(true);
    try {
      await customerService.signConsent({
        consentToken: token,
        fullName: fullName.trim() || undefined,
        label,
        landmarkText: landmark,
        gateDescription: gate || undefined,
        unitPath: unit || undefined,
        deliveryNotes: notes || undefined,
        latitude: parseFloat(lat) || 6.4474,
        longitude: parseFloat(lng) || 3.4842,
      });

      setIsSuccess(true);
      setTimeout(() => {
        router.push('/lite/dashboard');
      }, 2500);
    } catch (err: any) {
      alert(err.message || 'Failed to sign consent. Please try again.');
    } finally {
      setIsSigning(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center animate-spin">
            <Compass className="w-5 h-5 text-emerald-400" />
          </div>
          <span className="text-xs text-slate-400 font-medium">Validating consent invitation...</span>
        </div>
      </div>
    );
  }

  if (error || !consentDetails) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Invalid Consent Link</h2>
          <p className="text-xs text-slate-400">{error || 'This invitation has already been used or expired.'}</p>
          <a
            href="/lite"
            className="inline-block bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors"
          >
            Go to Landmaka Lite &rarr;
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white">
      {/* Top Header */}
      <header className="border-b border-slate-900 px-6 py-4 flex items-center justify-between max-w-3xl mx-auto w-full">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-md shadow-emerald-500/20">
            <MapPin className="w-4 h-4 text-white" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold tracking-tight text-white text-base">Landmaka</span>
            <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 rounded border border-emerald-500/30">
              Consent
            </span>
          </div>
        </div>
        <span className="text-xs text-slate-400">Secure Delivery Handshake</span>
      </header>

      {/* Main Form */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-xl">
          {isSuccess ? (
            <div className="bg-slate-900 border border-emerald-500/50 rounded-2xl p-8 text-center space-y-4 shadow-2xl shadow-emerald-950/40">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-extrabold text-white">Boom! Profile Activated & Consent Signed</h2>
              <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                Your delivery location has been shared with{' '}
                <strong className="text-emerald-400 font-bold">{consentDetails.merchant.name}</strong>.
                Your Landmaka Lite account is active so you never have to explain your gate or landmark again!
              </p>
              <div className="pt-2">
                <span className="text-[11px] text-slate-500 animate-pulse">
                  Redirecting to your delivery command center...
                </span>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
              {/* Partner Banner */}
              <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-500/30 rounded-xl p-4 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-black text-base flex items-center justify-center">
                  {consentDetails.merchant.name.charAt(0)}
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
                    Order Delivery Request
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    {consentDetails.merchant.name} is requesting your delivery instructions
                  </h3>
                </div>
              </div>

              <div className="text-xs text-slate-400 leading-relaxed">
                Confirm your delivery directions below. Once you sign consent, your Landmaka Lite profile
                is automatically created, and your location is securely sent to {consentDetails.merchant.name} so riders deliver directly to your gate without repeated phone calls.
              </div>

              <form onSubmit={handleSignConsent} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Your Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Adebayo Kolawole"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Verified Phone</label>
                    <input
                      type="text"
                      disabled
                      value={consentDetails.customer.phoneNumber}
                      className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-3 py-2 text-slate-400 text-xs font-mono cursor-not-allowed"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Nearest Landmark or Major Junction *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Opposite FCMB Bank, off Admiralty Way, Lekki"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Gate & Compound Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Black sliding gate with lion knocker"
                      value={gate}
                      onChange={(e) => setGate(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Door / Unit Instructions</label>
                    <input
                      type="text"
                      placeholder="e.g. Flat 4B, 2nd floor"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Rider Note (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Call when arriving at security gate"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex items-start gap-2.5 text-slate-400 text-[11px] leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span>
                    By signing, you grant {consentDetails.merchant.name} permission to use this location
                    for package dispatch. You can revoke this permission anytime from your Landmaka dashboard.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={isSigning}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 text-sm disabled:opacity-50 mt-2"
                >
                  {isSigning ? (
                    <span>Activating Profile & Sharing Location...</span>
                  ) : (
                    <>
                      <span>Sign Consent & Activate Profile 🚀</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-slate-900 py-4 px-6 text-center text-[11px] text-slate-500">
        &copy; {new Date().getFullYear()} Landmaka Infrastructure &bull; Zero Phone Calls Delivery
      </footer>
    </div>
  );
}

export default function ConsentSigningPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center animate-spin">
            <Compass className="w-4 h-4 text-emerald-400" />
          </div>
        </div>
      }
    >
      <ConsentSigningContent />
    </Suspense>
  );
}
