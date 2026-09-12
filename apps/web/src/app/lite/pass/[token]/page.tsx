'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  MapPin,
  Navigation,
  ExternalLink,
  ShieldCheck,
  Compass,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';
import { customerService } from '@/services/customer';

export default function DeliveryPassPage() {
  const params = useParams();
  const token = params?.token as string;

  const [passData, setPassData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    const fetchPass = async () => {
      try {
        const data = await customerService.getPublicPass(token);
        setPassData(data);
      } catch (err: any) {
        setError(err.message || 'Delivery pass not found or expired.');
      } finally {
        setIsLoading(false);
      }
    };
    fetchPass();
  }, [token]);

  const handleCopyLandmark = () => {
    if (!passData) return;
    navigator.clipboard.writeText(
      `${passData.landmarkText}${passData.gateDescription ? ` | Gate: ${passData.gateDescription}` : ''}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center animate-spin">
            <Compass className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-xs text-slate-400">Loading delivery instructions...</span>
        </div>
      </div>
    );
  }

  if (error || !passData) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <h2 className="text-sm font-bold text-white">Delivery Pass Not Found</h2>
          <p className="text-xs text-slate-400">{error || 'This delivery pass link has expired or is invalid.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white">
      {/* Top Banner */}
      <header className="border-b border-slate-900 px-4 sm:px-6 py-3.5 bg-slate-950 sticky top-0 z-10 flex items-center justify-between max-w-md mx-auto w-full">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center">
            <MapPin className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-sm text-white">Landmaka Delivery Pass</span>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30">
          Rider Guide
        </span>
      </header>

      {/* Main Rider Content */}
      <main className="flex-1 max-w-md mx-auto w-full p-4 space-y-4">
        {/* Recipient Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Recipient
            </span>
            <h2 className="text-base font-bold text-white">{passData.recipientName}</h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">{passData.recipientPhone}</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        {/* Big Navigation Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={passData.googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-xs shadow-lg shadow-emerald-600/30 transition-all"
          >
            <Navigation className="w-4 h-4" />
            <span>Google Maps</span>
          </a>
          <a
            href={`https://waze.com/ul?ll=${passData.latitude},${passData.longitude}&navigate=yes`}
            target="_blank"
            rel="noreferrer"
            className="bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-xs border border-slate-700 transition-all"
          >
            <Compass className="w-4 h-4 text-blue-400" />
            <span>Open Waze</span>
          </a>
        </div>

        {/* Landmark & Gate Guide */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                Nearest Landmark
              </span>
              <button
                onClick={handleCopyLandmark}
                className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 font-semibold"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="text-sm font-bold text-white bg-slate-950 p-3 rounded-xl border border-slate-800">
              📍 {passData.landmarkText}
            </p>
          </div>

          {passData.gateDescription && (
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                Gate & Compound
              </span>
              <p className="text-xs text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800">
                🚪 {passData.gateDescription}
              </p>
            </div>
          )}

          {passData.unitPath && (
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                Unit / Flat Directions
              </span>
              <p className="text-xs text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800">
                🏢 {passData.unitPath}
              </p>
            </div>
          )}

          {passData.deliveryNotes && (
            <div className="bg-amber-500/10 border border-amber-500/30 p-3.5 rounded-xl text-xs text-amber-300">
              <span className="font-bold text-[10px] uppercase tracking-wider block mb-0.5 text-amber-400">
                Special Delivery Instruction:
              </span>
              {passData.deliveryNotes}
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500 font-mono">
            <span>Coordinates:</span>
            <span>{passData.latitude.toFixed(5)}, {passData.longitude.toFixed(5)}</span>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-900 py-3 text-center text-[10px] text-slate-500">
        Powered by Landmaka Infrastructure &bull; No Call Deliveries
      </footer>
    </div>
  );
}
