'use client';

import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import ImageCapturePicker from '@/components/ImageCapturePicker';
import { useCreateProofDelivery, useProofDeliveries } from '@/services/dashboard/hook';
import type { ProofOfDeliveryItem } from '@/services/dashboard/type';
import { proofOfDeliveryFormSchema, splitPhotoValue, zodResolverFor, type ProofOfDeliveryFormValues } from '@/services/dashboard/schemas';
import { Spinner } from '@/components/ui/Spinner';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField } from '@/components/ui/FormField';

export default function ProofOfDeliveryPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'OTP' | 'FLAGGED'>('ALL');
  const [cardWidthMode, setCardWidthMode] = useState<'slim' | 'compact'>('slim');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const { data: serverRecords, isLoading, isError, error, refetch } = useProofDeliveries(
    filterType === 'ALL' ? undefined : { filterType },
  );
  const createMutation = useCreateProofDelivery();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [isLocating, setIsLocating] = useState(false);

  // Dispute Dossier Inspection Modal
  const [activeDossierItem, setActiveDossierItem] = useState<ProofOfDeliveryItem | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ProofOfDeliveryFormValues>({ resolver: zodResolverFor(proofOfDeliveryFormSchema) });

  const records: ProofOfDeliveryItem[] = useMemo(() => serverRecords ?? [], [serverRecords]);

  const filteredRecords = records.filter((r) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      r.trackingReference.toLowerCase().includes(q) ||
      r.recipientName.toLowerCase().includes(q) ||
      r.landmarkText.toLowerCase().includes(q) ||
      (r.riderName || '').toLowerCase().includes(q)
    );
  });

  const totalProofs = records.length;
  const otpCount = records.filter((r) => r.otpVerified).length;
  const otpRate = totalProofs > 0 ? Math.round((otpCount / totalProofs) * 1000) / 10 : 0;
  const photoCount = records.filter((r) => r.podPhotoUrl).length;
  const totalCalls = records.reduce((sum, r) => sum + (r.callAttempts || 0), 0);

  // Auto-detect GPS Coordinates from Device
  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('latitude', Number(pos.coords.latitude.toFixed(4)), { shouldValidate: true });
        setValue('longitude', Number(pos.coords.longitude.toFixed(4)), { shouldValidate: true });
        setValue('geotag', `${pos.coords.latitude.toFixed(4)}° N, ${pos.coords.longitude.toFixed(4)}° E`);
        setIsLocating(false);
        toast.success('GPS coordinates captured from device.');
      },
      () => {
        setIsLocating(false);
        toast.error('Could not determine GPS coordinates. Please ensure location permissions are enabled.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleLogPod = (values: ProofOfDeliveryFormValues) => {
    const { hosted, isLocalOnly } = splitPhotoValue(photoUrl);
    if (isLocalOnly) {
      toast.info('Device photo is stored locally only — hosted photo storage is coming soon. Saving without it.');
    }
    createMutation.mutate(
      {
        trackingReference: values.trackingReference.trim(),
        recipientName: values.recipientName.trim(),
        landmarkText: values.landmarkText.trim(),
        latitude: values.latitude,
        longitude: values.longitude,
        gateDescription: values.gateDescription?.trim() || undefined,
        geotag: values.geotag?.trim() || undefined,
        podPhotoUrl: values.podPhotoUrl?.trim() || hosted || undefined,
        riderName: values.riderName?.trim() || undefined,
        riderVehicle: values.riderVehicle?.trim() || undefined,
        callAttempts: values.callAttempts ?? 0,
        otpCode: values.otpCode?.trim() || undefined,
      },
      {
        onSuccess: (res) => {
          toast.success(`Proof of delivery recorded! Certificate ${res.certificate.verificationHash}.`);
          reset();
          setPhotoUrl('');
          setIsModalOpen(false);
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  return (
    <div className="p-space-lg space-y-space-md">
      {/* Header Banner - Compact & Clean */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-lowest px-5 py-4 rounded-xl shadow-xs border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-headline-sm text-on-surface font-semibold text-lg">
              Proof of Delivery (POD) Evidence Hub
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-tertiary/10 text-tertiary font-label-caps text-[10px] font-bold border border-tertiary/30">
              PRD FLOW C
            </span>
          </div>
          <p className="font-body-sm text-on-surface-variant text-xs mt-0.5">
            Geostamped entrance photos, device GPS geotags, and recipient OTP verification.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-white text-xs font-semibold shadow-xs transition-all shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]">verified</span>
          <span>Log Proof Record</span>
        </button>
      </div>

      {isError ? (
        <ErrorAlert
          title="Could not load proof records"
          message={error?.message || 'Failed to load proof of delivery records.'}
          onRetry={() => refetch()}
        />
      ) : null}

      {/* Proof Health KPIs - Compact Single-Row Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="px-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-medium uppercase font-label-caps text-on-surface-variant block">Total Proofs</span>
            <span className="text-lg font-bold font-mono-sm text-on-surface">{isLoading ? '—' : totalProofs}</span>
          </div>
          <span className="text-[10px] font-mono-sm text-tertiary font-semibold bg-tertiary/10 px-2 py-0.5 rounded">Live</span>
        </div>

        <div className="px-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-medium uppercase font-label-caps text-on-surface-variant block">OTP Match Rate</span>
            <span className="text-lg font-bold font-mono-sm text-tertiary">{isLoading ? '—' : `${otpRate}%`}</span>
          </div>
          <span className="material-symbols-outlined text-[20px] text-tertiary">pin</span>
        </div>

        <div className="px-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-medium uppercase font-label-caps text-on-surface-variant block">With Photo</span>
            <span className="text-lg font-bold font-mono-sm text-on-surface">{isLoading ? '—' : photoCount}</span>
          </div>
          <span className="material-symbols-outlined text-[20px] text-indigo-600">photo_camera</span>
        </div>

        <div className="px-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-medium uppercase font-label-caps text-on-surface-variant block">Courier Calls</span>
            <span className="text-lg font-bold font-mono-sm text-tertiary">{isLoading ? '—' : totalCalls}</span>
          </div>
          <span className="material-symbols-outlined text-[20px] text-tertiary">call</span>
        </div>
      </div>

      {/* Search, Filter & View Toggle Toolbar */}
      <div className="p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/30 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="w-full md:w-80 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-on-surface-variant focus-within:border-primary text-xs">
          <span className="material-symbols-outlined text-[16px]">search</span>
          <input
            className="bg-transparent w-full text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            placeholder="Search tracking, recipient, gate, rider..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-mono-sm text-on-surface-variant">Filter:</span>
            {(['ALL', 'OTP', 'FLAGGED'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono-sm transition-all ${
                  filterType === t
                    ? 'bg-primary text-white font-bold'
                    : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                }`}
              >
                {t === 'ALL' ? 'All' : t === 'OTP' ? 'OTP Only' : 'Flags'}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-outline-variant/60"></div>

          {/* Card Width Size Selector (Slim vs Compact) */}
          {viewMode === 'grid' && (
            <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono-sm">
              <span className="text-on-surface-variant text-[10px]">Width:</span>
              <button
                onClick={() => setCardWidthMode('slim')}
                className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                  cardWidthMode === 'slim'
                    ? 'bg-primary text-white font-bold'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                }`}
                title="Narrow cards (~205px wide)"
              >
                Slim
              </button>
              <button
                onClick={() => setCardWidthMode('compact')}
                className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                  cardWidthMode === 'compact'
                    ? 'bg-primary text-white font-bold'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                }`}
                title="Medium cards (~245px wide)"
              >
                Compact
              </button>
            </div>
          )}

          <div className="h-4 w-px bg-outline-variant/60"></div>

          {/* View Mode Toggle: Compact Grid vs Dense Table */}
          <div className="flex items-center p-0.5 rounded-lg bg-surface-container-low border border-outline-variant/30">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1 rounded flex items-center justify-center transition-colors ${
                viewMode === 'grid' ? 'bg-surface-container-lowest text-primary shadow-xs' : 'text-on-surface-variant'
              }`}
              title="Narrow Card Grid"
            >
              <span className="material-symbols-outlined text-[17px]">grid_view</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1 rounded flex items-center justify-center transition-colors ${
                viewMode === 'table' ? 'bg-surface-container-lowest text-primary shadow-xs' : 'text-on-surface-variant'
              }`}
              title="Compact Table List"
            >
              <span className="material-symbols-outlined text-[17px]">view_list</span>
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(190px,215px))]">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : filteredRecords.length === 0 && !isError ? (
        <EmptyState
          title={records.length === 0 ? 'No proof records yet' : 'No records match your filters'}
          description={
            records.length === 0
              ? 'Log your first proof of delivery to start building tamper-proof evidence.'
              : 'Try a different search term or filter.'
          }
          action={
            records.length === 0 ? (
              <button
                onClick={() => setIsModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold"
              >
                Log proof record
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* SPACE-EFFICIENT NARROW CARD GRID */}
          {viewMode === 'grid' && (
            <div
              className={`grid gap-3 ${
                cardWidthMode === 'slim'
                  ? 'grid-cols-[repeat(auto-fill,minmax(190px,215px))]'
                  : 'grid-cols-[repeat(auto-fill,minmax(230px,255px))]'
              }`}
            >
              {filteredRecords.map((item) => (
                <div
                  key={item.id}
                  className={`bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden flex flex-col justify-between hover:border-primary/50 hover:shadow-sm transition-all group ${
                    cardWidthMode === 'slim' ? 'max-w-[215px]' : 'max-w-[255px]'
                  }`}
                >
                  <div>
                    {/* Compact Photo Thumbnail Header */}
                    <div
                      onClick={() => setActiveDossierItem(item)}
                      className="h-24 w-full bg-surface-container-low relative overflow-hidden border-b border-outline-variant/30 cursor-pointer"
                    >
                      {item.podPhotoUrl ? (
                        <img
                          src={item.podPhotoUrl}
                          alt="Proof"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-on-surface-variant gap-0.5">
                          <span className="material-symbols-outlined text-[18px] text-slate-400">photo_camera</span>
                          <span className="text-[9px] font-mono-sm">Geostamped Photo</span>
                        </div>
                      )}

                      <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                        {item.otpVerified && (
                          <span className="bg-emerald-600/90 text-white backdrop-blur-xs px-1.5 py-0.2 rounded text-[8px] font-mono-sm font-bold shadow-xs flex items-center gap-0.5">
                            <span className="material-symbols-outlined text-[9px]">check</span>
                            <span>OTP</span>
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-1 left-1.5 text-[8px] text-white font-mono-sm bg-black/60 backdrop-blur-xs px-1.5 py-0.2 rounded">
                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}
                      </div>
                    </div>

                    {/* Compact Metadata Body */}
                    <div className="p-2.5 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-sm font-bold text-[11px] text-primary truncate">
                          {item.trackingReference}
                        </span>
                        <span className="text-[9px] text-on-surface-variant font-mono-sm">
                          LOS
                        </span>
                      </div>

                      <h3 className="font-semibold text-xs text-on-surface truncate">
                        {item.recipientName}
                      </h3>

                      <div className="text-[10px] text-on-surface-variant truncate flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px] text-on-surface-variant/70 shrink-0">place</span>
                        <span className="truncate">{item.landmarkText}</span>
                      </div>

                      {item.gateDescription && (
                        <div className="text-[9px] text-on-surface-variant font-mono-sm truncate bg-surface-container-low px-1.5 py-0.5 rounded">
                          Gate: {item.gateDescription}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Action Row */}
                  <div className="p-2 bg-surface-container-low/40 border-t border-outline-variant/20 flex items-center justify-between text-[10px] font-mono-sm">
                    <span className="text-tertiary font-semibold truncate text-[9px]">
                      {item.callAttempts === 0 ? '0 calls' : `${item.callAttempts} call${item.callAttempts > 1 ? 's' : ''}`}
                    </span>

                    <button
                      onClick={() => setActiveDossierItem(item)}
                      className="text-primary hover:text-primary-container font-semibold flex items-center gap-0.5 shrink-0 text-[10px]"
                    >
                      <span>Dossier</span>
                      <span className="material-symbols-outlined text-[12px]">chevron_right</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* SPACE-EFFICIENT DENSE DATA TABLE VIEW */}
          {viewMode === 'table' && (
            <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono-sm">
                  <thead className="bg-surface-container-low text-on-surface-variant border-b border-outline-variant/30 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2.5">Photo</th>
                      <th className="px-3 py-2.5">Tracking #</th>
                      <th className="px-3 py-2.5 font-sans">Recipient</th>
                      <th className="px-3 py-2.5 font-sans">Delivered Landmark</th>
                      <th className="px-3 py-2.5">Geotag Coordinates</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Courier</th>
                      <th className="px-3 py-2.5 text-right">Dossier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20 text-on-surface">
                    {filteredRecords.map((item) => (
                      <tr key={item.id} className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="px-3 py-1.5">
                          <div
                            onClick={() => setActiveDossierItem(item)}
                            className="w-10 h-10 rounded overflow-hidden bg-surface-container-low cursor-pointer border border-outline-variant/30 relative shrink-0"
                          >
                            {item.podPhotoUrl ? (
                              <img src={item.podPhotoUrl} alt="Drop-off" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <span className="material-symbols-outlined text-[16px]">photo_camera</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-bold text-primary whitespace-nowrap">{item.trackingReference}</td>
                        <td className="px-3 py-2 font-sans font-medium text-on-surface whitespace-nowrap">{item.recipientName}</td>
                        <td className="px-3 py-2 font-sans text-on-surface-variant max-w-xs truncate">{item.landmarkText}</td>
                        <td className="px-3 py-2 text-on-surface-variant whitespace-nowrap text-[11px]">{item.geotag || `${item.latitude}, ${item.longitude}`}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {item.otpVerified ? (
                            <span className="px-2 py-0.5 rounded-full bg-tertiary/10 text-tertiary font-bold text-[10px]">
                              OTP VERIFIED
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[10px]">
                              PHOTO STAMP
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-on-surface-variant whitespace-nowrap">{item.riderName || '—'}</td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <button
                            onClick={() => setActiveDossierItem(item)}
                            className="px-2 py-1 rounded bg-surface-container-low hover:bg-surface-container text-primary font-semibold text-[11px]"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Log POD Modal with Reusable ImageCapturePicker */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 text-on-surface max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-outline-variant/40 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-tertiary/10 text-tertiary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">verified</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-base text-on-surface font-semibold">
                    Record Proof of Delivery (Flow C)
                  </h3>
                  <p className="font-body-sm text-[11px] text-on-surface-variant">
                    PRD FR7–FR9: Geostamp, Photo Evidence & OTP Verification
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded hover:bg-surface-container-low text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit(handleLogPod)} className="space-y-3 font-body-sm">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <FormField label="Tracking Reference *" error={errors.trackingReference?.message} htmlFor="pod-ref">
                  <input
                    id="pod-ref"
                    type="text"
                    {...register('trackingReference')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Recipient Name *" error={errors.recipientName?.message} htmlFor="pod-rec">
                  <input
                    id="pod-rec"
                    type="text"
                    {...register('recipientName')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <FormField label="Delivered Landmark Address *" error={errors.landmarkText?.message} htmlFor="pod-landmark">
                <input
                  id="pod-landmark"
                  type="text"
                  {...register('landmarkText')}
                  placeholder="e.g. Admiralty Way, Opposite TotalEnergies, Lekki"
                  className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary text-xs"
                />
              </FormField>

              <FormField label="Gate / Compound Description" error={errors.gateDescription?.message} htmlFor="pod-gate">
                <input
                  id="pod-gate"
                  type="text"
                  {...register('gateDescription')}
                  placeholder="e.g. Yellow gate, ring bell at security post"
                  className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary text-xs"
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <FormField label="Latitude *" error={errors.latitude?.message} htmlFor="pod-lat">
                  <input
                    id="pod-lat"
                    type="number"
                    step="any"
                    {...register('latitude')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Longitude *" error={errors.longitude?.message} htmlFor="pod-lng">
                  <input
                    id="pod-lng"
                    type="number"
                    step="any"
                    {...register('longitude')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              {/* Geotag Input with Current GPS detection */}
              <div className="text-xs">
                <div className="flex items-center justify-between mb-1">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    Geotag Coordinates (PRD FR7)
                  </label>
                  <button
                    type="button"
                    onClick={handleDetectGps}
                    disabled={isLocating}
                    className="text-[10px] text-primary hover:underline font-mono-sm flex items-center gap-0.5 disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[13px]">my_location</span>
                    <span>{isLocating ? <Spinner label="Locating…" /> : 'Use Current Device GPS'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  {...register('geotag')}
                  placeholder="6.4474° N, 3.4731° E"
                  className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <FormField label="Drop-off OTP Code (FR8)" error={errors.otpCode?.message} htmlFor="pod-otp">
                  <input
                    id="pod-otp"
                    type="text"
                    {...register('otpCode')}
                    placeholder="4-digit OTP code"
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Rider Phone Calls Made" error={errors.callAttempts?.message} htmlFor="pod-calls">
                  <input
                    id="pod-calls"
                    type="number"
                    min={0}
                    max={50}
                    {...register('callAttempts')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <FormField label="Rider Name" error={errors.riderName?.message} htmlFor="pod-rider">
                  <input
                    id="pod-rider"
                    type="text"
                    {...register('riderName')}
                    placeholder="e.g. Emeka Nwosu"
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Rider Vehicle" error={errors.riderVehicle?.message} htmlFor="pod-vehicle">
                  <input
                    id="pod-vehicle"
                    type="text"
                    {...register('riderVehicle')}
                    placeholder="e.g. TVS Neo XR"
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              {/* Device File Pick or Live Camera Photo Evidence Component */}
              <div className="pt-1">
                <ImageCapturePicker
                  value={photoUrl}
                  onChange={setPhotoUrl}
                  label="Drop-off Photo Evidence (Pick from Device or Use Device Camera)"
                />
                <FormField label="Or paste a hosted photo URL (https)" error={errors.podPhotoUrl?.message} htmlFor="pod-photo-url">
                  <input
                    id="pod-photo-url"
                    type="url"
                    {...register('podPhotoUrl')}
                    placeholder="https://…"
                    className="mt-2 w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-white font-semibold transition-all shadow-xs text-xs disabled:opacity-60"
                >
                  {createMutation.isPending ? <Spinner label="Storing…" /> : 'Confirm & Store Proof Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispute Resolution Dossier Certificate Modal */}
      {activeDossierItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 text-on-surface">
            <div className="flex items-center justify-between border-b border-outline-variant/30 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-tertiary/10 text-tertiary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">verified</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-sm font-semibold text-on-surface">
                    Landmaka POD Certificate & Audit Dossier
                  </h3>
                  <p className="font-mono-sm text-[10px] text-on-surface-variant">
                    Tracking Reference: {activeDossierItem.trackingReference}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveDossierItem(null)}
                className="p-1 rounded hover:bg-surface-container-low text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Photo preview in dossier */}
            {activeDossierItem.podPhotoUrl && (
              <div className="h-44 rounded-xl overflow-hidden border border-outline-variant/40 relative">
                <img
                  src={activeDossierItem.podPhotoUrl}
                  alt="Dossier evidence"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2 left-2 bg-black/75 text-white font-mono-sm text-[10px] px-2 py-0.5 rounded">
                  Geotag: {activeDossierItem.geotag || `${activeDossierItem.latitude}, ${activeDossierItem.longitude}`}
                </div>
              </div>
            )}

            {/* Tamper-proof metadata table */}
            <div className="space-y-2 text-xs font-mono-sm bg-surface-container-low p-3.5 rounded-xl border border-outline-variant/30">
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Verification Hash:</span>
                <span className="font-bold text-primary truncate max-w-[220px]">
                  {activeDossierItem.verificationHash ? `${activeDossierItem.verificationHash}` : 'Pending'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Recipient:</span>
                <span className="font-semibold text-on-surface">{activeDossierItem.recipientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Delivered Landmark:</span>
                <span className="font-semibold text-on-surface truncate max-w-[220px]">{activeDossierItem.landmarkText}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Gate Access Note:</span>
                <span className="text-on-surface truncate max-w-[220px]">{activeDossierItem.gateDescription || 'Verified'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">OTP Confirmation:</span>
                <span className="text-tertiary font-bold">{activeDossierItem.otpVerified ? 'PASS (Confirmed by customer)' : 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Courier In-Charge:</span>
                <span className="text-on-surface">{activeDossierItem.riderName || '—'}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/30">
              <button
                onClick={() => setActiveDossierItem(null)}
                className="px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-xs font-medium text-on-surface"
              >
                Close
              </button>
              <button
                onClick={() => toast.info('Audit PDF export is coming soon. The tamper-proof hash above is the source of truth.')}
                className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-white text-xs font-semibold shadow-xs"
              >
                Download Audit Certificate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
