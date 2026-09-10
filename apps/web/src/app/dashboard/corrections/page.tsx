'use client';

import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  useAcceptCorrection,
  useCorrections,
  useCreateCorrection,
  useRejectCorrection,
} from '@/services/dashboard/hook';
import { correctionFormSchema, zodResolverFor, type CorrectionFormValues } from '@/services/dashboard/schemas';
import { timeAgoSince } from '@/lib/format';
import { Spinner } from '@/components/ui/Spinner';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField } from '@/components/ui/FormField';

export default function CorrectionLoopPage() {
  const { data: serverCorrections, isLoading, isError, error, refetch } = useCorrections();
  const acceptMutation = useAcceptCorrection();
  const rejectMutation = useRejectCorrection();
  const createMutation = useCreateCorrection();
  const [activeTab, setActiveTab] = useState<'PENDING' | 'RESOLVED'>('PENDING');
  const [showForm, setShowForm] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CorrectionFormValues>({
    resolver: zodResolverFor(correctionFormSchema),
    defaultValues: { pinDriftMeters: 0, riderConfidence: 80 },
  });

  const items = useMemo(() => {
    if (!serverCorrections) return [];
    return serverCorrections.map((c) => ({
      id: c.id,
      deliveryRef: c.deliveryRef,
      landmarkText: c.landmarkText,
      originalGate: c.originalGate || 'Standard gate entrance',
      reportedGate: c.reportedGate,
      pinDriftMeters: c.pinDriftMeters ?? 0,
      riderName: c.riderName,
      riderConfidence: c.riderConfidence ?? 80,
      type: c.type,
      status: c.status,
      timestamp: timeAgoSince(c.createdAt),
    }));
  }, [serverCorrections]);

  const pendingItems = items.filter((i) => i.status === 'PENDING_REVIEW');
  const resolvedItems = items.filter((i) => i.status !== 'PENDING_REVIEW');
  const displayItems = activeTab === 'PENDING' ? pendingItems : resolvedItems;

  const handleAccept = (id: string) => {
    setPendingId(id);
    acceptMutation.mutate(id, {
      onSuccess: (res) => toast.success(res.message || 'Correction accepted. A new location version was created.'),
      onError: (e) => toast.error(e.message),
      onSettled: () => setPendingId(null),
    });
  };

  const handleReject = (id: string) => {
    setPendingId(id);
    rejectMutation.mutate(id, {
      onSuccess: (res) => toast.success(res.message || 'Correction rejected. Original pin preserved.'),
      onError: (e) => toast.error(e.message),
      onSettled: () => setPendingId(null),
    });
  };

  const onSubmitCorrection = (values: CorrectionFormValues) => {
    createMutation.mutate(
      {
        deliveryRef: values.deliveryRef.trim(),
        landmarkText: values.landmarkText.trim(),
        reportedGate: values.reportedGate.trim(),
        riderName: values.riderName.trim(),
        pinDriftMeters: values.pinDriftMeters ?? 0,
        riderConfidence: values.riderConfidence ?? 80,
      },
      {
        onSuccess: (res) => {
          toast.success(res.message || 'Correction submitted for review.');
          reset();
          setShowForm(false);
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  return (
    <div className="p-space-lg space-y-space-lg">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-lowest p-space-lg rounded-xl shadow-xs border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-headline-lg text-on-surface font-semibold">Location Correction Loop & Audit</h1>
            <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label-caps text-[10px]">
              PRD Flow D (FR10-FR12)
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-sm mt-1">
            Post-delivery rider accuracy validation, conflict resolution, and pin drift threshold review.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('PENDING')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'PENDING'
                ? 'bg-primary text-on-primary font-semibold shadow-xs'
                : 'bg-surface-container-low text-on-surface-variant'
            }`}
          >
            Review Queue ({pendingItems.length})
          </button>
          <button
            onClick={() => setActiveTab('RESOLVED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'RESOLVED'
                ? 'bg-primary text-on-primary font-semibold shadow-xs'
                : 'bg-surface-container-low text-on-surface-variant'
            }`}
          >
            Resolved History ({resolvedItems.length})
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface-container-low text-primary border border-primary/30"
          >
            {showForm ? 'Close form' : 'Submit correction'}
          </button>
        </div>
      </div>

      {isError ? (
        <ErrorAlert
          title="Could not load corrections"
          message={error?.message || 'Failed to load the correction queue.'}
          onRetry={() => refetch()}
        />
      ) : null}

      {showForm ? (
        <form
          onSubmit={handleSubmit(onSubmitCorrection)}
          className="bg-surface-container-lowest rounded-xl p-5 shadow-xs border border-outline-variant/30 grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <FormField label="Delivery reference" error={errors.deliveryRef?.message} htmlFor="cor-deliveryRef">
            <input id="cor-deliveryRef" {...register('deliveryRef')} placeholder="KWK-LOS-9924" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
          </FormField>
          <FormField label="Rider name" error={errors.riderName?.message} htmlFor="cor-rider">
            <input id="cor-rider" {...register('riderName')} placeholder="Sunday Oladipo" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
          </FormField>
          <div className="md:col-span-2">
            <FormField label="Landmark" error={errors.landmarkText?.message} htmlFor="cor-landmark">
              <input id="cor-landmark" {...register('landmarkText')} placeholder="Ikeja GRA (Behind Zenith Bank)" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
            </FormField>
          </div>
          <div className="md:col-span-2">
            <FormField label="Reported gate" error={errors.reportedGate?.message} htmlFor="cor-gate">
              <textarea id="cor-gate" {...register('reportedGate')} rows={2} placeholder="Blue gate. Small tailor shop beside entrance" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
            </FormField>
          </div>
          <FormField label="Pin drift (meters)" error={errors.pinDriftMeters?.message} htmlFor="cor-drift">
            <input id="cor-drift" type="number" min={0} max={100000} {...register('pinDriftMeters')} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
          </FormField>
          <FormField label="Rider confidence (0–100)" error={errors.riderConfidence?.message} htmlFor="cor-conf">
            <input id="cor-conf" type="number" min={0} max={100} {...register('riderConfidence')} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
          </FormField>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold disabled:opacity-60"
            >
              {createMutation.isPending ? <Spinner label="Submitting…" /> : 'Submit correction'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Rules Information Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
        <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/30 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <span className="material-symbols-outlined text-[18px]">verified</span>
            <span>FR11: Promotion Rule</span>
          </div>
          <p className="text-xs text-on-surface-variant">
            Locations automatically graduate from <strong>Unverified</strong> to <strong>Trusted</strong> after 2–3 independent rider confirmations.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/30 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
            <span className="material-symbols-outlined text-[18px]">warning</span>
            <span>FR11: Conflict Review</span>
          </div>
          <p className="text-xs text-on-surface-variant">
            Conflicting cues (e.g. blue gate vs black gate) are never overwritten silently; they are routed to this ops queue.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/30 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-error">
            <span className="material-symbols-outlined text-[18px]">near_me</span>
            <span>FR12: Pin Drift Detection</span>
          </div>
          <p className="text-xs text-on-surface-variant">
            Pin nudges beyond a 200-meter radius threshold trigger an alert for manual inspection to protect against bad data.
          </p>
        </div>
      </div>

      {/* Audit Items List */}
      <div className="space-y-space-md">
        {isLoading ? (
          <TableSkeleton rows={4} cols={2} />
        ) : displayItems.length === 0 && !isError ? (
          <EmptyState
            title={activeTab === 'PENDING' ? 'Queue is clear!' : 'No resolved corrections yet'}
            description={
              activeTab === 'PENDING'
                ? 'No pending location conflicts or excessive pin drift alerts.'
                : 'Accepted and rejected corrections will appear here.'
            }
            action={
              <button
                onClick={() => setShowForm(true)}
                className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
              >
                Submit a correction
              </button>
            }
          />
        ) : (
          displayItems.map((item) => {
            const busy = pendingId === item.id && (acceptMutation.isPending || rejectMutation.isPending);
            return (
              <div
                key={item.id}
                className="bg-surface-container-lowest rounded-xl p-5 shadow-xs border border-outline-variant/30 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline-variant/30 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-md text-primary font-bold text-xs">{item.deliveryRef}</span>
                    {item.type === 'GATE_CONFLICT' && (
                      <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[10px] font-label-caps">
                        Conflicting Gate Description
                      </span>
                    )}
                    {item.type === 'PIN_DRIFT_ALERT' && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-label-caps border border-amber-300">
                        Pin Drift Alert (&gt;200m Threshold)
                      </span>
                    )}
                    {item.type === 'CONFIRMATION' && (
                      <span className="px-2 py-0.5 rounded-full bg-tertiary/10 text-tertiary text-[10px] font-label-caps">
                        Confirmed Accurate
                      </span>
                    )}
                  </div>
                  <span className="font-mono-sm text-xs text-on-surface-variant">{item.timestamp}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 bg-surface-container-low rounded-lg space-y-1">
                    <span className="font-label-caps text-[10px] text-on-surface-variant">ORIGINAL RECORDED DATA</span>
                    <p className="text-xs font-semibold text-on-surface">{item.landmarkText}</p>
                    <p className="text-xs text-on-surface-variant">Gate: {item.originalGate}</p>
                  </div>

                  <div className="p-3 bg-surface-container-low rounded-lg space-y-1 border border-primary/20">
                    <span className="font-label-caps text-[10px] text-primary font-bold">RIDER CORRECTION REPORT</span>
                    <p className="text-xs font-semibold text-on-surface">{item.reportedGate}</p>
                    <div className="flex items-center justify-between text-[11px] font-mono-sm text-on-surface-variant pt-1">
                      <span>Courier: {item.riderName}</span>
                      <span className="font-semibold text-primary">Pin Nudge: {item.pinDriftMeters}m</span>
                    </div>
                  </div>
                </div>

                {item.status === 'PENDING_REVIEW' && (
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/30">
                    <button
                      onClick={() => handleReject(item.id)}
                      disabled={busy}
                      className="px-3.5 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-error text-xs font-medium transition-colors disabled:opacity-60"
                    >
                      {busy ? <Spinner label="Working…" /> : 'Reject Correction'}
                    </button>
                    <button
                      onClick={() => handleAccept(item.id)}
                      disabled={busy}
                      className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-xs font-medium transition-all shadow-xs disabled:opacity-60"
                    >
                      {busy ? <Spinner label="Saving…" /> : 'Accept & Create New Version (v2)'}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
