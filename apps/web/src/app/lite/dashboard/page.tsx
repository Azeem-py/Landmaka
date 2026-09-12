'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  MapPin,
  Plus,
  Trash2,
  Edit2,
  ShieldCheck,
  Share2,
  ExternalLink,
  Copy,
  Check,
  Building2,
  Home,
  Briefcase,
  AlertCircle,
  LogOut,
  Navigation,
  Compass,
  CheckCircle2,
  User,
  Phone,
  Sparkles,
  Lock,
} from 'lucide-react';
import {
  customerService,
  CustomerProfile,
  CustomerSavedLocation,
  CustomerConsentItem,
} from '@/services/customer';

export default function CustomerDashboardPage() {
  const router = useRouter();

  // State
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [locations, setLocations] = useState<CustomerSavedLocation[]>([]);
  const [consents, setConsents] = useState<CustomerConsentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'locations' | 'consents' | 'pass'>('locations');

  // New location modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [locLabel, setLocLabel] = useState('Home');
  const [locLandmark, setLocLandmark] = useState('');
  const [locGate, setLocGate] = useState('');
  const [locUnit, setLocUnit] = useState('');
  const [locNotes, setLocNotes] = useState('');
  const [locLat, setLocLat] = useState('6.4474');
  const [locLng, setLocLng] = useState('3.4842');
  const [isDefaultLoc, setIsDefaultLoc] = useState(false);
  const [isSubmittingLoc, setIsSubmittingLoc] = useState(false);
  const [isPinningGps, setIsPinningGps] = useState(false);
  const [gpsPinned, setGpsPinned] = useState(false);

  // Copy feedback state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchCustomerData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [profData, locsData, consentsData] = await Promise.all([
        customerService.getMe(),
        customerService.getLocations(),
        customerService.getConsents(),
      ]);
      setProfile(profData);
      setLocations(locsData);
      setConsents(consentsData);
    } catch (err: any) {
      // If unauthorized, redirect to /lite
      localStorage.removeItem('lm_customer_token');
      router.push('/lite');
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchCustomerData();
  }, [fetchCustomerData]);

  // GPS auto-pin
  const handleAutoPinGps = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setIsPinningGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocLat(pos.coords.latitude.toFixed(6));
        setLocLng(pos.coords.longitude.toFixed(6));
        setIsPinningGps(false);
        setGpsPinned(true);
        setTimeout(() => setGpsPinned(false), 3000);
      },
      (err) => {
        setIsPinningGps(false);
        alert('Could not retrieve GPS coordinates. Please ensure location services are enabled.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Create location submit
  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locLandmark.trim()) return;
    setIsSubmittingLoc(true);
    setStatusMessage(null);

    try {
      await customerService.createLocation({
        label: locLabel,
        landmarkText: locLandmark,
        gateDescription: locGate || undefined,
        unitPath: locUnit || undefined,
        deliveryNotes: locNotes || undefined,
        latitude: parseFloat(locLat) || 6.4474,
        longitude: parseFloat(locLng) || 3.4842,
        isDefault: isDefaultLoc,
      });

      setIsAddModalOpen(false);
      setLocLandmark('');
      setLocGate('');
      setLocUnit('');
      setLocNotes('');
      setStatusMessage({ type: 'success', text: 'New delivery address saved successfully!' });
      await fetchCustomerData();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to save address.' });
    } finally {
      setIsSubmittingLoc(false);
    }
  };

  // Delete location
  const handleDeleteLocation = async (id: string) => {
    if (!confirm('Are you sure you want to delete this saved location?')) return;
    try {
      await customerService.deleteLocation(id);
      setStatusMessage({ type: 'success', text: 'Address removed from your profile.' });
      await fetchCustomerData();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to delete address.' });
    }
  };

  // Revoke consent
  const handleRevokeConsent = async (consentId: string, merchantName: string) => {
    if (!confirm(`Revoke delivery access for ${merchantName}? They will no longer be able to view this address.`)) {
      return;
    }

    try {
      await customerService.revokeConsent(consentId);
      setStatusMessage({ type: 'success', text: `Access revoked for ${merchantName}.` });
      await fetchCustomerData();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to revoke consent.' });
    }
  };

  // Logout
  const handleLogout = async () => {
    await customerService.logout();
    router.push('/lite');
  };

  // Copy helper
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center animate-spin">
            <Compass className="w-5 h-5 text-emerald-400" />
          </div>
          <span className="text-xs text-slate-400 font-medium">Loading your Landmaka profile...</span>
        </div>
      </div>
    );
  }

  const primaryLoc = locations.find((l) => l.isDefault) || locations[0];
  const sharePassUrl = typeof window !== 'undefined' && primaryLoc ? `${window.location.origin}/lite/pass/${primaryLoc.id}` : '';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white">
      {/* Top Navigation */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-6 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-md shadow-emerald-500/20">
              <MapPin className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-white text-base">Landmaka</span>
                <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 rounded border border-emerald-500/30">
                  Lite
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-semibold text-white">
                {profile?.fullName || 'Landmaka Customer'}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {profile?.phoneNumber}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-900 rounded-lg transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">
        {/* Status Toast */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-xl text-xs flex items-center justify-between border ${
              statusMessage.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-slate-400 hover:text-white text-xs font-bold"
            >
              &times;
            </button>
          </div>
        )}

        {/* Profile Card Summary */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-900/90 to-emerald-950/40 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-lg">
              {profile?.fullName ? profile.fullName.charAt(0).toUpperCase() : 'L'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  {profile?.fullName || 'Landmaka Customer'}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold border border-emerald-500/20 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Verified Identity
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                {profile?.phoneNumber} {profile?.email ? `• ${profile.email}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex-1 sm:flex-initial bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Address</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 text-xs font-semibold gap-2">
          <button
            onClick={() => setActiveTab('locations')}
            className={`pb-3 px-3 flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'locations'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>My Saved Addresses ({locations.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('consents')}
            className={`pb-3 px-3 flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'consents'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Connected Apps ({consents.filter((c) => c.status === 'GRANTED').length})</span>
          </button>
          <button
            onClick={() => setActiveTab('pass')}
            className={`pb-3 px-3 flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'pass'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Share2 className="w-4 h-4" />
            <span>Delivery Pass (WhatsApp)</span>
          </button>
        </div>

        {/* TAB 1: SAVED LOCATIONS */}
        {activeTab === 'locations' && (
          <div className="space-y-4">
            {locations.length === 0 ? (
              <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                  <MapPin className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-white">No delivery addresses saved yet</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Add your home, work, or parents address with clear gate & landmark directions so riders can deliver without calling you.
                </p>
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add First Address</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {locations.map((loc) => (
                  <div
                    key={loc.id}
                    className={`bg-slate-900/90 border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all hover:border-slate-700 ${
                      loc.isDefault ? 'border-emerald-500/50 shadow-lg shadow-emerald-950/20' : 'border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                            {loc.label.toLowerCase().includes('home') ? (
                              <Home className="w-3.5 h-3.5 text-emerald-400" />
                            ) : loc.label.toLowerCase().includes('work') ? (
                              <Briefcase className="w-3.5 h-3.5 text-teal-400" />
                            ) : (
                              <Building2 className="w-3.5 h-3.5 text-blue-400" />
                            )}
                            {loc.label}
                          </span>
                          {loc.isDefault && (
                            <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                              Default
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDeleteLocation(loc.id)}
                            className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg transition-colors"
                            title="Delete Address"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                            Nearest Landmark
                          </span>
                          <p className="text-sm font-semibold text-slate-100 mt-0.5">
                            {loc.landmarkText}
                          </p>
                        </div>

                        {loc.gateDescription && (
                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                              Gate & Compound
                            </span>
                            <p className="text-slate-300">{loc.gateDescription}</p>
                          </div>
                        )}

                        {loc.unitPath && (
                          <div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                              Unit / Flat Directions
                            </span>
                            <p className="text-slate-300">{loc.unitPath}</p>
                          </div>
                        )}

                        {loc.deliveryNotes && (
                          <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 text-[11px] text-amber-300/90">
                            <span className="font-semibold block text-[10px] uppercase text-amber-400">
                              Rider Note:
                            </span>
                            {loc.deliveryNotes}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                      <div className="text-slate-400 font-mono text-[10px]">
                        GPS: {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                      </div>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${loc.latitude},${loc.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
                      >
                        <span>Open Pin</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CONNECTED BUSINESSES & CONSENTS */}
        {activeTab === 'consents' && (
          <div className="space-y-4">
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-300">
              <ShieldCheck className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-white block mb-0.5">Privacy First Cross-App Delivery</span>
                You decide which businesses can access your delivery instructions. When you revoke consent,
                that business loses access to your address details instantly.
              </div>
            </div>

            {consents.length === 0 ? (
              <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-10 text-center space-y-2">
                <ShieldCheck className="w-8 h-8 text-slate-500 mx-auto" />
                <h3 className="text-sm font-bold text-white">No Connected Businesses Yet</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  When you order from businesses using Landmaka, your granted permissions will be listed here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {consents.map((c) => {
                  const isGranted = c.status === 'GRANTED';
                  return (
                    <div
                      key={c.id}
                      className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center font-bold text-emerald-400 text-sm">
                          {c.merchant.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-bold text-white">{c.merchant.name}</h4>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                isGranted
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                  : 'bg-slate-800 text-slate-400 border-slate-700'
                              }`}
                            >
                              {isGranted ? 'Active Access' : 'Revoked'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Shared: <span className="text-slate-200">{c.customerLocation?.label || 'Default Address'}</span>
                            {c.grantedAt && (
                              <span className="text-slate-500 ml-2">
                                &bull; Granted {new Date(c.grantedAt).toLocaleDateString()}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      {isGranted && (
                        <button
                          onClick={() => handleRevokeConsent(c.id, c.merchant.name)}
                          className="text-xs text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 px-3 py-1.5 rounded-lg transition-colors font-semibold"
                        >
                          Revoke Access
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: WHATSAPP DELIVERY PASS */}
        {activeTab === 'pass' && (
          <div className="space-y-5">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
                    Landmaka Delivery Pass
                  </span>
                  <h3 className="text-base font-bold text-white mt-1">
                    Send to WhatsApp Sellers & Dispatch Riders
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Ordering from an Instagram seller, pharmacy, or WhatsApp store?
                    Send your Landmaka Pass link so their rider navigates straight to your gate without calling.
                  </p>
                </div>
              </div>

              {primaryLoc ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                    <input
                      type="text"
                      readOnly
                      value={sharePassUrl}
                      className="flex-1 bg-transparent text-xs text-emerald-400 font-mono outline-none"
                    />
                    <button
                      onClick={() => copyToClipboard(sharePassUrl, 'pass-link')}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
                    >
                      {copiedId === 'pass-link' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Pre-formatted WhatsApp Message */}
                  <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 text-xs space-y-2">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                      Quick WhatsApp Template:
                    </span>
                    <p className="text-slate-300 italic font-mono text-[11px] leading-relaxed">
                      &ldquo;Hi! Here are my exact delivery instructions and gate directions on Landmaka: {sharePassUrl}&rdquo;
                    </p>
                    <button
                      onClick={() =>
                        copyToClipboard(
                          `Hi! Here are my exact delivery instructions and gate directions on Landmaka: ${sharePassUrl}`,
                          'whatsapp-msg'
                        )
                      }
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 pt-1"
                    >
                      {copiedId === 'whatsapp-msg' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied WhatsApp Message!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy WhatsApp Message</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Preview of what rider sees */}
                  <div className="pt-3 border-t border-slate-800">
                    <span className="text-xs font-bold text-slate-400 block mb-2">
                      Rider Preview:
                    </span>
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{primaryLoc.label} Address</span>
                        <span className="text-[10px] text-emerald-400 font-mono">Landmaka Verified</span>
                      </div>
                      <p className="text-slate-200 font-semibold">📍 {primaryLoc.landmarkText}</p>
                      {primaryLoc.gateDescription && (
                        <p className="text-slate-400">🚪 Gate: {primaryLoc.gateDescription}</p>
                      )}
                      {primaryLoc.unitPath && (
                        <p className="text-slate-400">🏢 Door: {primaryLoc.unitPath}</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 py-4 text-center">
                  Please add a saved location first to generate your Landmaka Pass.
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ADD LOCATION MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span>Add Delivery Address</span>
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white text-sm font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateLocation} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Address Label *</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Home', 'Work', 'Other'].map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setLocLabel(lbl)}
                      className={`py-2 rounded-xl font-semibold border transition-all ${
                        locLabel === lbl
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-300">
                    Nearest Landmark or Major Junction *
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoPinGps}
                    disabled={isPinningGps}
                    className="text-emerald-400 hover:text-emerald-300 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{isPinningGps ? 'Pinning...' : gpsPinned ? '✓ GPS Captured' : 'Auto-Pin GPS'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="e.g. Opposite FCMB Bank, off Admiralty Way, Lekki"
                  value={locLandmark}
                  onChange={(e) => setLocLandmark(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Gate & Compound</label>
                  <input
                    type="text"
                    placeholder="e.g. Black sliding gate with lion knocker"
                    value={locGate}
                    onChange={(e) => setLocGate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Path to Unit / Door</label>
                  <input
                    type="text"
                    placeholder="e.g. Flat 4B, 2nd floor on right"
                    value={locUnit}
                    onChange={(e) => setLocUnit(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Delivery Notes for Rider</label>
                <input
                  type="text"
                  placeholder="e.g. Ring bell twice; call when arriving at security gate"
                  value={locNotes}
                  onChange={(e) => setLocNotes(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 text-xs"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="defaultLoc"
                  checked={isDefaultLoc}
                  onChange={(e) => setIsDefaultLoc(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-700 text-emerald-600 focus:ring-emerald-500 bg-slate-950"
                />
                <label htmlFor="defaultLoc" className="text-slate-300 font-semibold cursor-pointer">
                  Set as my primary default delivery address
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold px-4 py-2 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingLoc}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2 rounded-xl transition-all shadow-md shadow-emerald-600/30 flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSubmittingLoc ? 'Saving...' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-900 py-4 px-6 text-center text-[11px] text-slate-500">
        &copy; {new Date().getFullYear()} Landmaka Infrastructure &bull; Your Universal Delivery Identity
      </footer>
    </div>
  );
}
