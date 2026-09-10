'use client';
import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import ImageCapturePicker from '@/components/ImageCapturePicker';
import { useCreateLocation, useDeleteLocation, useLocations } from '@/services/dashboard/hook';
import { uploadMedia } from '@/services/dashboard';
import { locationFormSchema, splitPhotoValue, zodResolverFor, type LocationFormValues } from '@/services/dashboard/schemas';
import { normalizeConfidence } from '@/lib/format';
import { Spinner } from '@/components/ui/Spinner';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField } from '@/components/ui/FormField';
import EmbeddableLocationWidget from '@/components/EmbeddableLocationWidget';

export default function CapturedLocationsPage() {
  const { data: serverLocations, isLoading, isError, error, refetch } = useLocations();
  const createLocationMutation = useCreateLocation();
  const deleteLocationMutation = useDeleteLocation();
  const [isWidgetOpen, setIsWidgetOpen] = useState(false);

  const locations = useMemo(() => {
    if (!serverLocations) return [];
    return serverLocations.map((loc) => ({
      id: loc.id,
      landmarkText: loc.landmarkText || 'Captured Address',
      gateDescription: loc.gateDescription,
      unitPath: loc.unitPath,
      photoUrl: loc.photoUrl,
      latitude: loc.latitude,
      longitude: loc.longitude,
      confidenceScore: normalizeConfidence(loc.confidenceScore) ?? 0,
      status: loc.status,
      contactName: loc.contactName,
      contactPhone: loc.contactPhone,
      version: loc.version,
      createdAt: loc.createdAt ? new Date(loc.createdAt).toLocaleDateString() : 'Recently',
    }));
  }, [serverLocations]);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'TRUSTED' | 'UNVERIFIED' | 'FLAGGED'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LocationFormValues>({ resolver: zodResolverFor(locationFormSchema) });

  const handleCreateLocation = async (values: LocationFormValues) => {
    let finalPhotoUrl = values.photoUrl?.trim() || photoUrl;
    const { hosted, isLocalOnly } = splitPhotoValue(finalPhotoUrl);
    if (isLocalOnly && finalPhotoUrl.startsWith('data:')) {
      try {
        const uploaded = await uploadMedia({ data: finalPhotoUrl });
        if (uploaded?.url) finalPhotoUrl = uploaded.url;
      } catch {
        // Fallback without breaking creation
      }
    } else if (hosted) {
      finalPhotoUrl = hosted;
    }

    createLocationMutation.mutate(
      {
        landmarkText: values.landmarkText.trim(),
        gateDescription: values.gateDescription?.trim() || undefined,
        unitPath: values.unitPath?.trim() || undefined,
        photoUrl: finalPhotoUrl || undefined,
        latitude: values.latitude,
        longitude: values.longitude,
        contactName: values.contactName?.trim() || undefined,
        contactPhone: values.contactPhone?.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success('Location captured successfully.');
          reset();
          setPhotoUrl('');
          setIsModalOpen(false);
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('Delete this captured location? This cannot be undone.')) return;
    setDeletingId(id);
    deleteLocationMutation.mutate(id, {
      onSuccess: () => toast.success('Location deleted.'),
      onError: (e) => toast.error(e.message),
      onSettled: () => setDeletingId(null),
    });
  };

  const filtered = locations.filter((loc) => {
    const matchesSearch =
      !searchTerm ||
      loc.landmarkText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      loc.gateDescription?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      loc.contactName?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = filterStatus === 'ALL' || loc.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="p-space-lg space-y-space-lg">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-lowest p-space-lg rounded-xl shadow-xs border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-headline-lg text-on-surface font-semibold">Captured Locations</h1>
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-label-caps text-[10px]">
              PRD Flow A (FR1-FR3)
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-sm mt-1">
            Permanent, reusable coordinate pins with structured gate & access cues for Nigerian addresses.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setIsWidgetOpen(!isWidgetOpen)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 text-emerald-400 font-body-sm font-semibold transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">bolt</span>
            <span>{isWidgetOpen ? 'Hide Checkout Widget' : 'B2B2C 1-Click Widget'}</span>
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-body-sm font-medium shadow-xs transition-all shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">add_location_alt</span>
            <span>Capture Location</span>
          </button>
        </div>
      </div>

      {isWidgetOpen && (
        <div className="p-1">
          <EmbeddableLocationWidget
            apiKey={typeof window !== 'undefined' ? localStorage.getItem('lm_api_key') || 'sk_live_demo' : 'sk_live_demo'}
            onCaptured={() => {
              toast.success('Location captured & bound to your merchant account!');
              refetch();
            }}
          />
        </div>
      )}

      {isError ? (
        <ErrorAlert
          title="Could not load locations"
          message={error?.message || 'Failed to load captured locations.'}
          onRetry={() => refetch()}
        />
      ) : null}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
            search
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search landmarks, gates, contacts..."
            className="w-full pl-9 pr-4 py-2 bg-surface-container-lowest border border-outline-variant/40 rounded-lg text-on-surface font-body-sm focus:outline-none focus:ring-1 focus:ring-primary shadow-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1 bg-surface-container-lowest border border-outline-variant/40 p-1 rounded-lg shadow-xs">
            <button
              onClick={() => setFilterStatus('ALL')}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                filterStatus === 'ALL' ? 'bg-primary text-on-primary font-semibold' : 'text-on-surface-variant'
              }`}
            >
              All ({locations.length})
            </button>
            <button
              onClick={() => setFilterStatus('TRUSTED')}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                filterStatus === 'TRUSTED' ? 'bg-tertiary text-on-tertiary font-semibold' : 'text-on-surface-variant'
              }`}
            >
              Trusted
            </button>
            <button
              onClick={() => setFilterStatus('UNVERIFIED')}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                filterStatus === 'UNVERIFIED' ? 'bg-amber-600 text-white font-semibold' : 'text-on-surface-variant'
              }`}
            >
              Unverified
            </button>
            <button
              onClick={() => setFilterStatus('FLAGGED')}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                filterStatus === 'FLAGGED' ? 'bg-error text-on-error font-semibold' : 'text-error'
              }`}
            >
              Flagged
            </button>
          </div>
        </div>
      </div>

      {/* Locations Table */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={5} />
          </div>
        ) : filtered.length === 0 && !isError ? (
          <div className="p-4">
            <EmptyState
              title={locations.length === 0 ? 'No captured locations yet' : 'No locations match your filters'}
              description={
                locations.length === 0
                  ? 'Capture your first delivery pin to build a reusable address book.'
                  : 'Try a different search term or status filter.'
              }
              action={
                locations.length === 0 ? (
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                  >
                    Capture location
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-body-sm">
              <thead>
                <tr className="bg-surface-container-low font-label-caps text-on-surface-variant border-b border-outline-variant/30">
                  <th className="py-3 px-4">LOCATION ID</th>
                  <th className="py-3 px-4">LANDMARK & STRUCTURED CUES</th>
                  <th className="py-3 px-4">COORDINATES</th>
                  <th className="py-3 px-4">CONFIDENCE</th>
                  <th className="py-3 px-4">VERSION</th>
                  <th className="py-3 px-4">CONTACT</th>
                  <th className="py-3 px-4 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filtered.map((loc) => (
                  <tr key={loc.id} className="hover:bg-surface-container-low/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono-sm text-primary font-semibold">
                      {loc.id}
                    </td>
                    <td className="py-3.5 px-4 max-w-sm">
                      <div className="flex flex-col">
                        <span className="font-semibold text-on-surface">{loc.landmarkText}</span>
                        {loc.gateDescription && (
                          <span className="text-secondary text-xs mt-0.5">Gate: {loc.gateDescription}</span>
                        )}
                        {loc.unitPath && (
                          <span className="text-on-surface-variant text-[11px]">Path: {loc.unitPath}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-sm text-on-surface-variant text-xs">
                      {loc.latitude.toFixed(4)}° N, {loc.longitude.toFixed(4)}° E
                    </td>
                    <td className="py-3.5 px-4">
                      {loc.status === 'TRUSTED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary/10 text-tertiary font-mono-sm text-xs font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary"></span> {loc.confidenceScore}% Trusted
                        </span>
                      )}
                      {loc.status === 'UNVERIFIED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-mono-sm text-xs font-semibold border border-amber-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span> {loc.confidenceScore}% Unverified
                        </span>
                      )}
                      {loc.status === 'FLAGGED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-mono-sm text-xs font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-error"></span> {loc.confidenceScore}% Flagged
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono-sm text-xs text-on-surface-variant">
                      {loc.version > 1 ? `v${loc.version} (refined)` : `v${loc.version}`}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className="font-medium text-on-surface block">{loc.contactName || '—'}</span>
                      <span className="text-on-surface-variant">{loc.contactPhone || '—'}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDelete(loc.id)}
                        disabled={deletingId === loc.id}
                        className="px-2.5 py-1 rounded bg-surface-container-low hover:bg-red-50 text-error font-label-caps transition-colors disabled:opacity-60"
                      >
                        {deletingId === loc.id ? <Spinner label="Deleting…" /> : 'Delete'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Capture Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 text-on-surface max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-outline-variant/40 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">add_location_alt</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-base text-on-surface font-semibold">
                    Capture New Location (Flow A)
                  </h3>
                  <p className="font-body-sm text-[11px] text-on-surface-variant">
                    PRD FR1: Lat/Lng + landmark text + structured access fields
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded hover:bg-surface-container-low text-on-surface-variant">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit(handleCreateLocation)} className="space-y-3 font-body-sm">
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Latitude *" error={errors.latitude?.message} htmlFor="loc-lat">
                  <input
                    id="loc-lat"
                    type="number"
                    step="any"
                    placeholder="6.4520"
                    {...register('latitude')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Longitude *" error={errors.longitude?.message} htmlFor="loc-lng">
                  <input
                    id="loc-lng"
                    type="number"
                    step="any"
                    placeholder="3.4350"
                    {...register('longitude')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <FormField label="Landmark Text *" error={errors.landmarkText?.message} htmlFor="loc-landmark">
                <input
                  id="loc-landmark"
                  type="text"
                  placeholder="e.g. Beside Central Mosque, Yellow Gate, Surulere"
                  {...register('landmarkText')}
                  className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Gate Description" error={errors.gateDescription?.message} htmlFor="loc-gate">
                  <input
                    id="loc-gate"
                    type="text"
                    placeholder="e.g. Black gate with spikes"
                    {...register('gateDescription')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Unit Path / Floor" error={errors.unitPath?.message} htmlFor="loc-unit">
                  <input
                    id="loc-unit"
                    type="text"
                    placeholder="e.g. Flat 3, 2nd floor"
                    {...register('unitPath')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Contact Recipient" error={errors.contactName?.message} htmlFor="loc-contact">
                  <input
                    id="loc-contact"
                    type="text"
                    placeholder="e.g. Musa Ibrahim"
                    {...register('contactName')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Phone" error={errors.contactPhone?.message} htmlFor="loc-phone">
                  <input
                    id="loc-phone"
                    type="tel"
                    placeholder="e.g. +234 802 000 0000"
                    {...register('contactPhone')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <div>
                <ImageCapturePicker
                  value={photoUrl}
                  onChange={setPhotoUrl}
                  label="Entrance / Gate Photo (Pick from device or use camera)"
                />
                <FormField label="Or paste a hosted photo URL (https)" error={errors.photoUrl?.message} htmlFor="loc-photo-url">
                  <input
                    id="loc-photo-url"
                    type="url"
                    placeholder="https://…"
                    {...register('photoUrl')}
                    className="mt-2 w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLocationMutation.isPending}
                  className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-medium transition-all shadow-xs disabled:opacity-60"
                >
                  {createLocationMutation.isPending ? <Spinner label="Saving…" /> : 'Save Location'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
