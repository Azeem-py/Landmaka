'use client';

import React, { useState } from 'react';
import {
  MapPin,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Zap,
  Phone,
  ShieldCheck,
  Lock,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface EmbeddableLocationWidgetProps {
  apiKey: string;
  apiUrl?: string;
  onCaptured?: (location: { id: string; landmark: string; customerId?: string }) => void;
}

export default function EmbeddableLocationWidget({
  apiKey,
  apiUrl = 'http://localhost:9009',
  onCaptured,
}: EmbeddableLocationWidgetProps) {
  const [activeMode, setActiveMode] = useState<'b2b2c' | 'manual'>('b2b2c');

  // B2B2C 1-Click State
  const [phone, setPhone] = useState('');
  const [customerLookup, setCustomerLookup] = useState<any>(null);
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [otpCode, setOtpCode] = useState('123456');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isVerifyingConsent, setIsVerifyingConsent] = useState(false);

  // Manual Form State
  const [landmark, setLandmark] = useState('');
  const [gate, setGate] = useState('');
  const [unitPath, setUnitPath] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [saveToLite, setSaveToLite] = useState(true);
  const [lat, setLat] = useState('6.4474');
  const [lng, setLng] = useState('3.4842');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // General State
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capturedLocation, setCapturedLocation] = useState<{
    id: string;
    landmark: string;
    source?: string;
  } | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // 1. Lookup Customer by Phone
  const handleLookupPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;

    setIsLookingUp(true);
    setErrorMessage(null);
    setCustomerLookup(null);

    try {
      const res = await fetch(`${apiUrl}/api/v1/merchants/b2b2c/lookup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({ phoneNumber: phone }),
      });

      if (!res.ok) throw new Error('Lookup failed. Please check network or API key.');
      const data = await res.json();
      setCustomerLookup(data);
      if (data.locations?.length) {
        setSelectedLocationId(data.locations[0].id);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Lookup failed.');
    } finally {
      setIsLookingUp(false);
    }
  };

  // 2. Verify Consent & 1-Click Bind
  const handleVerifyConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifyingConsent(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`${apiUrl}/api/v1/merchants/b2b2c/verify-consent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({
          phoneNumber: phone,
          code: otpCode,
          customerLocationId: selectedLocationId || undefined,
        }),
      });

      if (!res.ok) throw new Error('Consent verification failed. Check code or try again.');
      const data = await res.json();

      const result = {
        id: data.location.id,
        landmark: data.location.landmarkText,
        source: 'Landmaka Lite 1-Click',
      };
      setCapturedLocation(result);
      if (onCaptured) onCaptured(result);
    } catch (err: any) {
      setErrorMessage(err.message || 'Verification failed.');
    } finally {
      setIsVerifyingConsent(false);
    }
  };

  // 3. Manual Submit & Optional Lite Registration
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!landmark.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (saveToLite && phone.trim()) {
        // Business registers customer & sends consent email
        const res = await fetch(`${apiUrl}/api/v1/merchants/b2b2c/request-consent`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
          },
          body: JSON.stringify({
            phoneNumber: phone,
            customerEmail: customerEmail || undefined,
            customerName: customerName || undefined,
            landmarkText: landmark,
            gateDescription: gate || undefined,
            unitPath: unitPath || undefined,
            latitude: parseFloat(lat),
            longitude: parseFloat(lng),
          }),
        });

        if (!res.ok) throw new Error('Location capture and registration failed.');
        const data = await res.json();

        // Also provision directly for this order
        const provRes = await fetch(`${apiUrl}/api/v1/locations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
          },
          body: JSON.stringify({
            latitude: parseFloat(lat),
            longitude: parseFloat(lng),
            landmarkText: landmark,
            gateDescription: gate || undefined,
            unitPath: unitPath || undefined,
            contactName: customerName || undefined,
            contactPhone: phone || undefined,
            createdBy: 'CUSTOMER',
          }),
        });
        const provData = await provRes.json();

        const result = {
          id: provData.id,
          landmark: provData.landmarkText,
          source: 'Landmaka Lite Registered & Bound',
        };
        setCapturedLocation(result);
        if (onCaptured) onCaptured(result);
      } else {
        // Standard legacy capture
        const res = await fetch(`${apiUrl}/api/v1/locations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
          },
          body: JSON.stringify({
            latitude: parseFloat(lat),
            longitude: parseFloat(lng),
            landmarkText: landmark,
            gateDescription: gate || undefined,
            unitPath: unitPath || undefined,
            createdBy: 'CUSTOMER',
          }),
        });

        if (!res.ok) throw new Error('Location capture failed.');
        const data = await res.json();
        const result = { id: data.id, landmark: data.landmarkText };
        setCapturedLocation(result);
        if (onCaptured) onCaptured(result);
      }
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyEmbedCode = () => {
    const code = `<script src="${apiUrl}/sdk/landmaka-widget.js" data-api-key="${apiKey}"></script>\n<div id="landmaka-checkout-widget" data-on-capture="handleLocationCapture"></div>`;
    navigator.clipboard.writeText(code);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-100 flex flex-col gap-4 shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
            Partner Checkout Integration (B2B2C)
          </span>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" />
            Landmaka 1-Click Delivery Address
          </h3>
        </div>
        <button
          onClick={copyEmbedCode}
          className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-1.5 transition-colors"
        >
          {copiedSnippet ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Widget Snippet</span>
            </>
          )}
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 p-1 bg-slate-950 border border-slate-800 rounded-xl text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setActiveMode('b2b2c');
            setErrorMessage(null);
          }}
          className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeMode === 'b2b2c'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>1-Click Landmaka Delivery</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveMode('manual');
            setErrorMessage(null);
          }}
          className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeMode === 'manual'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Manual Entry</span>
        </button>
      </div>

      {errorMessage && (
        <div className="bg-rose-500/10 border border-rose-500/30 p-3 rounded-xl text-xs text-rose-300">
          {errorMessage}
        </div>
      )}

      {/* SUCCESS STATE */}
      {capturedLocation ? (
        <div className="bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-xl flex flex-col gap-2">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
            <CheckCircle2 className="w-4 h-4" />
            <span>Delivery Destination Confirmed!</span>
          </div>
          <p className="text-xs text-slate-300">
            <span className="font-semibold">Landmark:</span> {capturedLocation.landmark}
          </p>
          {capturedLocation.source && (
            <span className="text-[10px] text-emerald-400/90 font-medium">
              &bull; {capturedLocation.source}
            </span>
          )}
          <div className="text-[11px] font-mono text-slate-400">
            Location ID: {capturedLocation.id}
          </div>
          <button
            onClick={() => {
              setCapturedLocation(null);
              setCustomerLookup(null);
            }}
            className="text-[11px] text-emerald-400 hover:underline text-left mt-1 font-semibold"
          >
            Change or use different address
          </button>
        </div>
      ) : activeMode === 'b2b2c' ? (
        /* B2B2C 1-CLICK FLOW */
        <div className="space-y-3 text-xs">
          {!customerLookup ? (
            <form onSubmit={handleLookupPhone} className="space-y-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Customer Phone Number
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    required
                    placeholder="080 1234 5678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <button
                    type="submit"
                    disabled={isLookingUp}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-4 py-2 rounded-xl transition-all shadow-md shadow-emerald-600/30 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isLookingUp ? 'Searching...' : '1-Click Look Up'}
                  </button>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Checks if customer has a saved Landmaka delivery profile for instant 1-tap consent.
                </span>
              </div>
            </form>
          ) : customerLookup.hasProfile ? (
            /* FOUND CUSTOMER - CONSENT STEP */
            <form onSubmit={handleVerifyConsent} className="space-y-3">
              <div className="bg-emerald-500/10 border border-emerald-500/30 p-3.5 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-400 flex items-center gap-1.5 text-xs">
                    <ShieldCheck className="w-4 h-4" />
                    Landmaka Profile Verified!
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {customerLookup.maskedPhone}
                  </span>
                </div>
                <p className="text-slate-300 text-xs">
                  Welcome back, <strong className="text-white">{customerLookup.customerName}</strong>!
                  Choose your saved address to share for this order:
                </p>

                {customerLookup.locations?.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {customerLookup.locations.map((loc: any) => (
                      <label
                        key={loc.id}
                        className={`flex items-center justify-between p-2 rounded-lg border cursor-pointer text-xs ${
                          selectedLocationId === loc.id
                            ? 'bg-slate-900 border-emerald-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="deliveryLoc"
                            checked={selectedLocationId === loc.id}
                            onChange={() => setSelectedLocationId(loc.id)}
                            className="text-emerald-500 focus:ring-0"
                          />
                          <span className="font-semibold">{loc.label}</span>
                          {loc.landmarkText && (
                            <span className="text-[11px] text-slate-400">({loc.landmarkText})</span>
                          )}
                        </div>
                        {loc.isDefault && (
                          <span className="text-[9px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-bold">
                            Default
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Consent Verification Code (Mock: 123456)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono text-center tracking-widest focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={isVerifyingConsent}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl transition-all shadow-md shadow-emerald-600/30 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isVerifyingConsent ? 'Verifying...' : 'Authorize & Deliver'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] pt-1">
                <button
                  type="button"
                  onClick={() => setCustomerLookup(null)}
                  className="text-slate-400 hover:text-white"
                >
                  &larr; Use different phone
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode('manual')}
                  className="text-emerald-400 hover:underline"
                >
                  Enter address manually
                </button>
              </div>
            </form>
          ) : (
            /* NOT FOUND ON LANDMAKA */
            <div className="space-y-3">
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 text-slate-300">
                <span className="font-bold text-white block mb-1">No Landmaka profile found for {phone}</span>
                Enter your landmark below. We will save it to your Landmaka Lite profile so you never have to give phone directions again!
              </div>
              <button
                type="button"
                onClick={() => setActiveMode('manual')}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2"
              >
                <span>Enter Address & Create Free Landmaka Profile</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* MANUAL CAPTURE WITH LANDMAKA LITE SAVE CHECKBOX */
        <form onSubmit={handleManualSubmit} className="flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-300 font-semibold block mb-1">
                Customer Phone
              </label>
              <input
                type="tel"
                placeholder="080 1234 5678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-semibold block mb-1">
                Customer Name
              </label>
              <input
                type="text"
                placeholder="Adebayo Kolawole"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="text-slate-300 font-semibold block mb-1">
              Nearest Landmark or Major Junction *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Opposite FCMB Bank, off Admiralty Way"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-300 font-semibold block mb-1">
                Gate & Compound
              </label>
              <input
                type="text"
                placeholder="e.g. Black sliding gate with spikes"
                value={gate}
                onChange={(e) => setGate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-semibold block mb-1">
                Path to Unit / Door
              </label>
              <input
                type="text"
                placeholder="e.g. Flat 4B, 2nd floor"
                value={unitPath}
                onChange={(e) => setUnitPath(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Landmaka Lite opt-in */}
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="saveToLiteCheck"
                checked={saveToLite}
                onChange={(e) => setSaveToLite(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 text-emerald-600 focus:ring-0 bg-slate-900"
              />
              <label htmlFor="saveToLiteCheck" className="text-slate-200 font-bold cursor-pointer">
                Save to Landmaka Lite (Universal 1-Click Delivery)
              </label>
            </div>
            {saveToLite && (
              <div>
                <input
                  type="email"
                  placeholder="Customer Email (for magic consent signing link)"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  We will email the customer a 1-click consent link to activate their profile!
                </span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 mt-1"
          >
            {isSubmitting ? 'Saving...' : 'Confirm Delivery Location & Pin'}
          </button>
        </form>
      )}
    </div>
  );
}
