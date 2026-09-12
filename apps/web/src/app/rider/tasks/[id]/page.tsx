'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  MapPin,
  Navigation,
  Compass,
  Phone,
  PhoneCall,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Camera,
  AlertTriangle,
  Copy,
  Check,
  Upload,
  RefreshCw,
  ExternalLink,
  Eye,
  KeyRound,
  FileCheck2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  riderService,
  type RiderTaskItem,
  type CompleteRiderTaskResult,
} from '@/services/rider';

export default function RiderTaskCockpitPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [task, setTask] = useState<RiderTaskItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Call tracking counter
  const [callCount, setCallCount] = useState(0);

  // Modals
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [showFailModal, setShowFailModal] = useState(false);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [certificateResult, setCertificateResult] = useState<CompleteRiderTaskResult | null>(null);

  // Form states
  const [otpInput, setOtpInput] = useState('');
  const [podPhotoUrl, setPodPhotoUrl] = useState('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedLandmark, setCopiedLandmark] = useState(false);

  // Fail form
  const [failReason, setFailReason] = useState<
    'COULD_NOT_LOCATE_ADDRESS' | 'CUSTOMER_UNREACHABLE' | 'CUSTOMER_UNAVAILABLE' | 'RESTRICTED_ACCESS_GATE' | 'OTHER'
  >('CUSTOMER_UNREACHABLE');
  const [failNotes, setFailNotes] = useState('');

  // Correction form
  const [reportedGate, setReportedGate] = useState('');
  const [driftMeters, setDriftMeters] = useState(0);

  const loadTask = async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await riderService.getTask(id);
      setTask(data);
      setCallCount(data.callAttempts || 0);
      if (data.location?.gateDescription) {
        setReportedGate(data.location.gateDescription);
      }
    } catch (err: any) {
      setError(err.message || 'Delivery task not found.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTask();
  }, [id]);

  const handleIncrementCall = () => {
    const newCount = callCount + 1;
    setCallCount(newCount);
    toast.info(`Call attempt logged: ${newCount}`);
  };

  const handleStartTransit = async () => {
    if (!task) return;
    setIsSubmitting(true);
    try {
      await riderService.updateStatus(task.id, 'IN_TRANSIT');
      toast.success('Status updated to EN ROUTE. Webhook dispatched to merchant.');
      await loadTask();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPhoto(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64Data = reader.result as string;
          const res = await riderService.uploadPhoto(base64Data, file.name);
          setPodPhotoUrl(res.url);
          toast.success('Proof photo uploaded successfully.');
        } catch (err: any) {
          toast.error(err.message || 'Failed to upload photo.');
        } finally {
          setIsUploadingPhoto(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setIsUploadingPhoto(false);
      toast.error('Could not read image file.');
    }
  };

  const handleCompleteDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;

    setIsSubmitting(true);

    // Grab GPS if supported
    let lat: number | undefined;
    let lng: number | undefined;
    let geotag: string | undefined;

    if (typeof window !== 'undefined' && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 4000,
            maximumAge: 10000,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
        geotag = `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`;
      } catch {
        // Fall back to location coordinates if geolocation unavailable
        lat = task.location?.latitude;
        lng = task.location?.longitude;
      }
    }

    try {
      const result = await riderService.completeTask(task.id, {
        otpCode: otpInput.trim() || undefined,
        podPhotoUrl: podPhotoUrl || undefined,
        latitude: lat,
        longitude: lng,
        geotag,
        callAttempts: callCount,
        riderName: 'Ibrahim (Courier)',
        riderVehicle: 'Motorcycle TVS Neo XR',
      });

      setCertificateResult(result);
      setShowCompleteModal(false);
      toast.success('Delivery certified! Webhook dispatched to merchant.');
      await loadTask();
    } catch (err: any) {
      toast.error(err.message || 'Failed to complete delivery.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFailDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;

    setIsSubmitting(true);
    try {
      await riderService.failTask(task.id, {
        failureReason: failReason,
        notes: failNotes.trim() || undefined,
        callAttempts: callCount,
      });
      setShowFailModal(false);
      toast.success('Delivery marked as failed. Webhook dispatched to merchant.');
      await loadTask();
    } catch (err: any) {
      toast.error(err.message || 'Failed to report failure.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !reportedGate.trim()) return;

    setIsSubmitting(true);
    try {
      await riderService.submitCorrection(task.id, {
        reportedGate: reportedGate.trim(),
        originalGate: task.location?.gateDescription || undefined,
        pinDriftMeters: driftMeters,
        riderName: 'Ibrahim (Courier)',
        riderConfidence: 90,
      });
      setShowCorrectionModal(false);
      toast.success('Gate correction logged to Operations Audit queue.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit correction.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyLandmark = () => {
    if (!task?.location?.landmarkText) return;
    navigator.clipboard.writeText(task.location.landmarkText);
    setCopiedLandmark(true);
    setTimeout(() => setCopiedLandmark(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin" />
          <span className="text-xs text-slate-400">Loading delivery instructions...</span>
        </div>
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full text-center space-y-3">
          <XCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <h2 className="text-sm font-bold text-white">Delivery Task Not Found</h2>
          <p className="text-xs text-slate-400">{error || 'Could not locate delivery task.'}</p>
          <Link
            href="/rider"
            className="inline-block px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold"
          >
            Back to Rider Hub
          </Link>
        </div>
      </div>
    );
  }

  const isDelivered = task.status === 'DELIVERED';
  const isFailed = task.status === 'FAILED';
  const isEnRoute = task.status === 'IN_TRANSIT';
  const isPending = task.status === 'PENDING' || task.status === 'DISPATCHED';

  const lat = task.location?.latitude ?? 6.5244;
  const lng = task.location?.longitude ?? 3.3792;
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const wazeUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white pb-12">
      {/* Mobile Sticky Navigation Header */}
      <header className="border-b border-slate-900 bg-slate-950/95 backdrop-blur sticky top-0 z-30 px-4 py-3 max-w-md mx-auto w-full">
        <div className="flex items-center justify-between">
          <Link
            href="/rider"
            className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white active:scale-95 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div className="text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              {task.merchant.name}
            </span>
            <span className="font-mono text-xs font-bold text-emerald-400">
              {task.trackingReference}
            </span>
          </div>

          <span
            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
              isDelivered
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                : isFailed
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                  : isEnRoute
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
            }`}
          >
            {task.status}
          </span>
        </div>
      </header>

      {/* Main Cockpit Body */}
      <main className="flex-1 max-w-md mx-auto w-full p-4 space-y-4">
        {/* Certificate Banner if Delivered */}
        {isDelivered && (
          <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-white block">Delivery Certified</span>
                <span className="font-mono text-[10px] text-emerald-400">
                  {task.proof?.verificationHash || 'SHA256 Certified POD'}
                </span>
              </div>
            </div>
            {task.proof?.otpVerified && (
              <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500 text-slate-950 px-2 py-0.5 rounded">
                OTP Verified
              </span>
            )}
          </div>
        )}

        {/* Failure Banner if Failed */}
        {isFailed && (
          <div className="bg-rose-950/40 border border-rose-500/30 rounded-2xl p-4 flex items-center gap-3">
            <XCircle className="w-6 h-6 text-rose-400 shrink-0" />
            <div>
              <span className="text-xs font-bold text-white block">Delivery Marked Failed</span>
              <p className="text-[11px] text-rose-300">{task.notes || 'Unreachable or address not found'}</p>
            </div>
          </div>
        )}

        {/* Recipient & Call Tracker Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Recipient
              </span>
              <h3 className="text-base font-bold text-white">{task.recipientName}</h3>
              {task.recipientPhone && (
                <p className="font-mono text-xs text-slate-400 mt-0.5">{task.recipientPhone}</p>
              )}
            </div>

            {/* 1-Tap Call Button */}
            {task.recipientPhone && (
              <a
                href={`tel:${task.recipientPhone}`}
                onClick={handleIncrementCall}
                className="bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-2.5 px-3.5 rounded-xl flex items-center gap-1.5 text-xs shadow-md shadow-emerald-900/40 transition-all"
              >
                <Phone className="w-4 h-4" />
                <span>Call</span>
              </a>
            )}
          </div>

          {/* Call Attempts Counter Bar */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 text-slate-400">
              <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
              <span>Calls Made:</span>
              <span className="font-mono font-bold text-white bg-slate-800 px-2 py-0.5 rounded">
                {callCount}
              </span>
            </div>

            <button
              onClick={handleIncrementCall}
              className="text-[11px] font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg border border-slate-700 transition-all active:scale-95"
            >
              +1 Call Logged
            </button>
          </div>
        </div>

        {/* Turn-by-Turn Navigation Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-xs shadow-lg shadow-emerald-900/30 transition-all"
          >
            <Navigation className="w-4 h-4" />
            <span>Google Maps</span>
          </a>
          <a
            href={wazeUrl}
            target="_blank"
            rel="noreferrer"
            className="bg-slate-900 hover:bg-slate-800 active:bg-slate-850 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-xs border border-slate-800 transition-all"
          >
            <Compass className="w-4 h-4 text-sky-400" />
            <span>Open Waze</span>
          </a>
        </div>

        {/* Gate Photo & Visual Cues Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {/* Gate Image Preview */}
          {task.location?.photoUrl ? (
            <div className="relative group cursor-pointer" onClick={() => setShowPhotoModal(true)}>
              <img
                src={task.location.photoUrl}
                alt="Entrance Gate Preview"
                className="w-full h-44 object-cover group-hover:scale-[1.01] transition-all"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs">
                <span className="bg-slate-950/80 backdrop-blur text-white text-[10px] font-semibold px-2 py-0.5 rounded border border-slate-800 flex items-center gap-1">
                  <Eye className="w-3 h-3 text-emerald-400" /> Tap to enlarge photo
                </span>
                <span className="text-[10px] bg-emerald-500 text-slate-950 font-bold px-1.5 py-0.5 rounded">
                  Gate Visual Match
                </span>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-950/40 border-b border-slate-800 text-center">
              <span className="text-xs text-slate-500 flex items-center justify-center gap-1">
                <Camera className="w-3.5 h-3.5" /> No gate photo pre-recorded for this location
              </span>
            </div>
          )}

          {/* Spatial Address Guide */}
          <div className="p-4 space-y-3.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                  Nearest Landmark
                </span>
                <button
                  onClick={handleCopyLandmark}
                  className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 font-semibold"
                >
                  {copiedLandmark ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedLandmark ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-sm font-bold text-white bg-slate-950 p-3 rounded-xl border border-slate-800">
                📍 {task.location?.landmarkText || 'Destination Reference'}
              </p>
            </div>

            {task.location?.gateDescription && (
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  Gate & Compound
                </span>
                <p className="text-xs text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800">
                  🚪 {task.location.gateDescription}
                </p>
              </div>
            )}

            {task.location?.unitPath && (
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  Unit / Floor Path
                </span>
                <p className="text-xs text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800">
                  🏢 {task.location.unitPath}
                </p>
              </div>
            )}

            {task.notes && (
              <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl text-xs text-amber-300">
                <span className="font-bold text-[10px] uppercase tracking-wider block mb-0.5 text-amber-400">
                  Special Instructions:
                </span>
                {task.notes}
              </div>
            )}

            {/* Quick Report Gate Conflict */}
            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setShowCorrectionModal(true)}
                className="text-[11px] text-slate-400 hover:text-amber-400 flex items-center gap-1 font-medium"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>Gate changed or pin off? Report correction</span>
              </button>
            </div>
          </div>
        </div>

        {/* Primary Action Button Bar */}
        {!isDelivered && !isFailed && (
          <div className="space-y-2 pt-2">
            {isPending && (
              <button
                onClick={handleStartTransit}
                disabled={isSubmitting}
                className="w-full bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-3.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/40 transition-all disabled:opacity-50"
              >
                <Navigation className="w-4 h-4" />
                <span>Start Trip &bull; Mark En Route</span>
              </button>
            )}

            {isEnRoute && (
              <button
                onClick={() => setShowCompleteModal(true)}
                className="w-full bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-3.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/40 transition-all"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>Arrived &bull; Complete Delivery (POD)</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowFailModal(true)}
                className="flex-1 bg-slate-900 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-500/40 text-rose-400 font-semibold py-2.5 px-3 rounded-xl text-xs transition-all"
              >
                Report Issue / Cannot Deliver
              </button>
              <button
                onClick={() => setShowCorrectionModal(true)}
                className="flex-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold py-2.5 px-3 rounded-xl text-xs transition-all"
              >
                Report Gate Change
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Full Photo Modal */}
      {showPhotoModal && task.location?.photoUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur flex items-center justify-center p-4"
          onClick={() => setShowPhotoModal(false)}
        >
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden p-2">
            <img
              src={task.location.photoUrl}
              alt="Gate Full View"
              className="w-full h-auto rounded-xl object-contain max-h-[75vh]"
            />
            <div className="p-3 text-center">
              <p className="text-xs font-bold text-white">{task.location.gateDescription || task.location.landmarkText}</p>
              <span className="text-[10px] text-slate-400 block mt-1">Tap anywhere to close</span>
            </div>
          </div>
        </div>
      )}

      {/* Complete Delivery Modal */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Certify Proof of Delivery</h3>
              </div>
              <button
                onClick={() => setShowCompleteModal(false)}
                className="text-slate-400 hover:text-white text-xs font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCompleteDelivery} className="space-y-4">
              {/* OTP Input */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Recipient OTP Code {task.expectedOtpRequired && <span className="text-emerald-400">*</span>}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="Enter 4 or 6 digit customer code"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 font-mono tracking-widest text-center text-lg text-white rounded-xl py-3 outline-none"
                    required={task.expectedOtpRequired}
                  />
                  <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-4" />
                </div>
                {task.expectedOtpRequired ? (
                  <span className="text-[10px] text-purple-400 block mt-1">
                    🔒 Recipient must read code from their SMS / WhatsApp
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500 block mt-1">
                    Optional if customer does not have code
                  </span>
                )}
              </div>

              {/* Photo Evidence Upload */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Gate / Package Handover Photo
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 bg-slate-950 border border-slate-800 hover:border-slate-700 py-3 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer active:scale-95 transition-all">
                    <Camera className="w-4 h-4 text-emerald-400" />
                    <span>{isUploadingPhoto ? 'Uploading...' : podPhotoUrl ? 'Change Photo' : 'Snap Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoUpload}
                      disabled={isUploadingPhoto}
                      className="hidden"
                    />
                  </label>
                  {podPhotoUrl && (
                    <div className="w-12 h-12 rounded-xl overflow-hidden border border-emerald-500/40 shrink-0">
                      <img src={podPhotoUrl} alt="Uploaded Proof" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              {/* Calls summary */}
              <div className="bg-slate-950 border border-slate-800 p-3 rounded-xl flex items-center justify-between text-xs text-slate-400">
                <span>Phone calls recorded:</span>
                <span className="font-mono font-bold text-white">{callCount} calls</span>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingPhoto}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl text-xs shadow-lg shadow-emerald-900/40 transition-all disabled:opacity-50"
                >
                  {isSubmitting ? 'Certifying & Dispatching Webhook...' : 'Certify & Complete Delivery'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delivery Failed Modal */}
      {showFailModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-rose-400">
                <XCircle className="w-5 h-5" />
                <h3 className="text-sm font-bold text-white">Report Delivery Issue</h3>
              </div>
              <button
                onClick={() => setShowFailModal(false)}
                className="text-slate-400 hover:text-white text-xs font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFailDelivery} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Reason</label>
                <select
                  value={failReason}
                  onChange={(e: any) => setFailReason(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white text-xs rounded-xl p-3 outline-none focus:border-rose-500"
                >
                  <option value="CUSTOMER_UNREACHABLE">Customer Phone Unreachable / Switched Off</option>
                  <option value="RESTRICTED_ACCESS_GATE">Estate Security Denied Gate Access</option>
                  <option value="CUSTOMER_UNAVAILABLE">Customer Unavailable / Away</option>
                  <option value="COULD_NOT_LOCATE_ADDRESS">Could Not Locate Landmark / Gate</option>
                  <option value="OTHER">Other Issue</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Field Notes</label>
                <textarea
                  value={failNotes}
                  onChange={(e) => setFailNotes(e.target.value)}
                  placeholder="Provide context on what happened at the gate..."
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-800 text-white text-xs rounded-xl p-3 outline-none focus:border-rose-500"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-rose-600 hover:bg-rose-500 text-white font-bold py-3 px-4 rounded-xl text-xs shadow-lg shadow-rose-900/40 transition-all disabled:opacity-50"
              >
                {isSubmitting ? 'Recording Failure...' : 'Confirm Delivery Failure'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Report Gate / Pin Correction Modal */}
      {showCorrectionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-sm font-bold text-white">Report Gate / Location Change</h3>
              </div>
              <button
                onClick={() => setShowCorrectionModal(false)}
                className="text-slate-400 hover:text-white text-xs font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCorrectionSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Observed Gate Description
                </label>
                <input
                  type="text"
                  value={reportedGate}
                  onChange={(e) => setReportedGate(e.target.value)}
                  placeholder="e.g. Painted green with electric wire on top"
                  className="w-full bg-slate-950 border border-slate-800 text-white text-xs rounded-xl p-3 outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Estimated Pin Drift (Meters)
                </label>
                <input
                  type="number"
                  value={driftMeters}
                  onChange={(e) => setDriftMeters(Number(e.target.value))}
                  placeholder="0"
                  className="w-full bg-slate-950 border border-slate-800 text-white text-xs rounded-xl p-3 outline-none focus:border-amber-500"
                />
                <span className="text-[10px] text-slate-500 block mt-1">
                  Over 200m triggers automatic Operations audit flag.
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-3 px-4 rounded-xl text-xs shadow-lg shadow-amber-900/40 transition-all disabled:opacity-50"
              >
                {isSubmitting ? 'Submitting...' : 'Submit to Operations Audit'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Certified Result Modal */}
      {certificateResult && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mx-auto">
              <FileCheck2 className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Delivery Certified!</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Proof of Delivery signed with SHA-256 certificate hash.
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-xs text-emerald-400">
              {certificateResult.certificate.verificationHash}
            </div>

            <div className="text-[11px] text-slate-400 space-y-1 text-left bg-slate-950 p-3 rounded-xl border border-slate-800">
              <div className="flex justify-between">
                <span>Status:</span>
                <span className="font-bold text-white">{certificateResult.certificate.statusCategory}</span>
              </div>
              <div className="flex justify-between">
                <span>OTP Verified:</span>
                <span className="font-bold text-white">
                  {certificateResult.certificate.otpVerified ? 'Yes (Trusted)' : 'Not verified'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Webhook Dispatched:</span>
                <span className="font-bold text-emerald-400">delivery.delivered</span>
              </div>
            </div>

            <button
              onClick={() => {
                setCertificateResult(null);
                router.push('/rider');
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl text-xs transition-all"
            >
              Back to Task Queue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
