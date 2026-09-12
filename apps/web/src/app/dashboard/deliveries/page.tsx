'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useCreateDelivery, useDeliveries, useRecordDeliveryOutcome } from '@/services/dashboard/hook';
import { deliveryFormSchema, deliveryOutcomeSchema, DELIVERY_FAILURE_REASONS, zodResolverFor, type DeliveryFormValues, type DeliveryOutcomeValues } from '@/services/dashboard/schemas';
import { normalizeConfidence, timeAgoSince } from '@/lib/format';
import { Spinner } from '@/components/ui/Spinner';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField } from '@/components/ui/FormField';

type RowStatus = 'DELIVERED' | 'EN_ROUTE' | 'ASSIGNED' | 'FAILED' | 'RESCHEDULED';

function toRowStatus(status: string): RowStatus {
  switch (status) {
    case 'IN_TRANSIT':
      return 'EN_ROUTE';
    case 'PENDING':
    case 'DISPATCHED':
      return 'ASSIGNED';
    case 'DELIVERED':
    case 'FAILED':
    case 'RESCHEDULED':
      return status;
    default:
      return 'ASSIGNED';
  }
}

export default function DeliveriesPage() {
  const { data: serverDeliveries, isLoading, isError, error, refetch } = useDeliveries();
  const createDeliveryMutation = useCreateDelivery();
  const outcomeMutation = useRecordDeliveryOutcome();

  const deliveries = useMemo(() => {
    if (!serverDeliveries) return [];
    return serverDeliveries.map((d) => {
      const status = toRowStatus(d.status);
      const confidence = normalizeConfidence(d.location?.confidenceScore);
      return {
        id: d.id,
        trackingReference: d.trackingReference || d.id,
        recipientName: d.recipientName || 'Recipient',
        recipientPhone: d.recipientPhone,
        landmarkText: d.location?.landmarkText || 'No linked location',
        isBaseline: d.isBaseline,
        status,
        confidenceScore: confidence,
        statusCategory: (d.status === 'FAILED'
          ? 'FLAGGED'
          : confidence !== null && confidence >= 80
            ? 'TRUSTED'
            : 'UNVERIFIED') as 'TRUSTED' | 'UNVERIFIED' | 'FLAGGED',
        timeAgo: timeAgoSince(d.createdAt),
        callAttempts: d.callAttempts || 0,
      };
    });
  }, [serverDeliveries]);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RowStatus>('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [outcomeFor, setOutcomeFor] = useState<string | null>(null);

  const createForm = useForm<DeliveryFormValues>({ resolver: zodResolverFor(deliveryFormSchema) });
  const outcomeForm = useForm<DeliveryOutcomeValues>({
    resolver: zodResolverFor(deliveryOutcomeSchema),
    defaultValues: { status: 'DELIVERED', callAttempts: 0 },
  });

  const filtered = deliveries.filter((item) => {
    const matchesSearch =
      !searchTerm ||
      item.trackingReference.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.recipientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.landmarkText.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const onCreate = (values: DeliveryFormValues) => {
    createDeliveryMutation.mutate(
      {
        trackingReference: values.trackingReference.trim(),
        recipientName: values.recipientName?.trim() || undefined,
        recipientPhone: values.recipientPhone?.trim() || undefined,
        locationId: values.locationId?.trim() || undefined,
        isBaseline: values.isBaseline ?? false,
      },
      {
        onSuccess: () => {
          toast.success('Delivery registered.');
          createForm.reset();
          setShowCreate(false);
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  const onOutcome = (values: DeliveryOutcomeValues) => {
    if (!outcomeFor) return;
    outcomeMutation.mutate(
      {
        id: outcomeFor,
        payload: {
          status: values.status,
          callAttempts: values.callAttempts,
          transitDurationMinutes: values.transitDurationMinutes,
          failureReason: values.failureReason || undefined,
          notes: values.notes?.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success(`Outcome recorded: ${values.status}.`);
          outcomeForm.reset({ status: 'DELIVERED', callAttempts: 0 });
          setOutcomeFor(null);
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
            <h1 className="font-headline-lg text-on-surface font-semibold">Deliveries & Dispatch</h1>
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-label-caps text-[10px]">
              PRD Flow B & C
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-sm mt-1">
            Real-time delivery status, rider assignment, and proof-of-delivery logging across Lagos metro.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-container-low border border-primary/30 text-primary font-body-sm font-semibold transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>New Delivery</span>
          </button>
          <Link
            href="/dashboard/proof-of-delivery"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-body-sm font-medium shadow-xs transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">verified</span>
            <span>Log Proof of Delivery</span>
          </Link>
        </div>
      </div>

      {isError ? (
        <ErrorAlert
          title="Could not load deliveries"
          message={error?.message || 'Failed to load deliveries.'}
          onRetry={() => refetch()}
        />
      ) : null}

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
            search
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search tracking #, recipient, landmark..."
            className="w-full pl-9 pr-4 py-2 bg-surface-container-lowest border border-outline-variant/40 rounded-lg text-on-surface font-body-sm focus:outline-none focus:ring-1 focus:ring-primary shadow-xs"
          />
        </div>

        <div className="flex items-center gap-1 bg-surface-container-lowest border border-outline-variant/40 p-1 rounded-lg shadow-xs overflow-x-auto w-full sm:w-auto">
          {(['ALL', 'EN_ROUTE', 'DELIVERED', 'ASSIGNED', 'FAILED', 'RESCHEDULED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                statusFilter === s ? 'bg-primary text-on-primary font-semibold' : 'text-on-surface-variant'
              }`}
            >
              {s === 'ALL' ? `All (${deliveries.length})` : s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Deliveries Table */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={5} />
          </div>
        ) : filtered.length === 0 && !isError ? (
          <div className="p-4">
            <EmptyState
              title={deliveries.length === 0 ? 'No deliveries yet' : 'No deliveries match your filters'}
              description={
                deliveries.length === 0
                  ? 'Register your first delivery to start dispatching.'
                  : 'Try a different search term or status filter.'
              }
              action={
                deliveries.length === 0 ? (
                  <button
                    onClick={() => setShowCreate(true)}
                    className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                  >
                    New delivery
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
                  <th className="py-3 px-4">DISPATCH ID</th>
                  <th className="py-3 px-4">TRACKING REF</th>
                  <th className="py-3 px-4">RECIPIENT & DESTINATION</th>
                  <th className="py-3 px-4">COHORT</th>
                  <th className="py-3 px-4">STATUS</th>
                  <th className="py-3 px-4">CONFIDENCE</th>
                  <th className="py-3 px-4">CALLS</th>
                  <th className="py-3 px-4 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-surface-container-low/50 transition-colors ${
                      item.status === 'FAILED' ? 'bg-error-container/10' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 font-mono-sm font-semibold text-primary">
                      #{item.id}
                    </td>
                    <td className="py-3.5 px-4 font-mono-sm text-xs font-medium text-on-surface">
                      {item.trackingReference}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="flex flex-col">
                        <span className="font-semibold text-on-surface">{item.recipientName}</span>
                        <span className="text-on-surface-variant text-[11px] truncate">{item.landmarkText}</span>
                        {item.recipientPhone && (
                          <span className="text-secondary text-[10px] truncate">{item.recipientPhone}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-label-caps font-bold ${
                        item.isBaseline ? 'bg-surface-container-low text-on-surface-variant' : 'bg-primary/10 text-primary'
                      }`}>
                        {item.isBaseline ? 'BASELINE' : 'PILOT'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {item.status === 'DELIVERED' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-tertiary/10 text-tertiary font-label-caps text-[10px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary"></span>
                          DELIVERED
                        </span>
                      )}
                      {item.status === 'EN_ROUTE' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-label-caps text-[10px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
                          EN ROUTE
                        </span>
                      )}
                      {item.status === 'ASSIGNED' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-caps text-[10px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                          ASSIGNED
                        </span>
                      )}
                      {item.status === 'FAILED' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-label-caps text-[10px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-error"></span>
                          FAILED
                        </span>
                      )}
                      {item.status === 'RESCHEDULED' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-label-caps text-[10px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                          RESCHEDULED
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono-sm text-xs">
                      <span
                        className={`font-semibold ${
                          item.statusCategory === 'FLAGGED'
                            ? 'text-error'
                            : item.statusCategory === 'TRUSTED'
                            ? 'text-tertiary'
                            : 'text-amber-600'
                        }`}
                      >
                        {item.confidenceScore !== null ? `${item.confidenceScore}%` : '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono-sm text-xs text-on-surface-variant">
                      {item.callAttempts} calls
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/rider/tasks/${encodeURIComponent(item.id)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 font-label-caps transition-colors font-semibold flex items-center gap-1"
                          title="Open Rider Cockpit View"
                        >
                          <span className="material-symbols-outlined text-[14px]">two_wheeler</span>
                          <span>Rider App</span>
                        </Link>
                        <button
                          onClick={() => {
                            setOutcomeFor(item.id);
                            outcomeForm.reset({ status: 'DELIVERED', callAttempts: item.callAttempts });
                          }}
                          className="px-2.5 py-1 rounded bg-surface-container-low hover:bg-surface-container text-primary font-label-caps transition-colors font-semibold"
                        >
                          Outcome
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create modal */}
      {showCreate ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base">Register delivery</h3>
              <button onClick={() => setShowCreate(false)} className="p-1 rounded hover:bg-surface-container-low">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={createForm.handleSubmit(onCreate)} className="space-y-3">
              <FormField label="Tracking reference *" error={createForm.formState.errors.trackingReference?.message} htmlFor="del-ref">
                <input id="del-ref" {...createForm.register('trackingReference')} placeholder="ORD-98231" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Recipient" error={createForm.formState.errors.recipientName?.message} htmlFor="del-rec">
                  <input id="del-rec" {...createForm.register('recipientName')} placeholder="Dare Olatunji" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
                </FormField>
                <FormField label="Phone" error={createForm.formState.errors.recipientPhone?.message} htmlFor="del-phone">
                  <input id="del-phone" {...createForm.register('recipientPhone')} placeholder="+2348011223344" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
                </FormField>
              </div>
              <FormField label="Location ID (optional)" error={createForm.formState.errors.locationId?.message} htmlFor="del-loc">
                <input id="del-loc" {...createForm.register('locationId')} placeholder="Paste a captured location ID" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
              </FormField>
              <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input type="checkbox" {...createForm.register('isBaseline')} className="rounded text-primary focus:ring-primary" />
                <span>Record as pre-pilot baseline delivery</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 rounded-lg bg-surface-container-low text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={createDeliveryMutation.isPending} className="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold disabled:opacity-60">
                  {createDeliveryMutation.isPending ? <Spinner label="Saving…" /> : 'Register'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Outcome modal */}
      {outcomeFor ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base">Record outcome</h3>
              <button onClick={() => setOutcomeFor(null)} className="p-1 rounded hover:bg-surface-container-low">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={outcomeForm.handleSubmit(onOutcome)} className="space-y-3">
              <FormField label="Outcome *" error={outcomeForm.formState.errors.status?.message} htmlFor="out-status">
                <select id="out-status" {...outcomeForm.register('status')} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs">
                  <option value="DELIVERED">DELIVERED</option>
                  <option value="FAILED">FAILED</option>
                  <option value="RESCHEDULED">RESCHEDULED</option>
                </select>
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Call attempts *" error={outcomeForm.formState.errors.callAttempts?.message} htmlFor="out-calls">
                  <input id="out-calls" type="number" min={0} max={50} {...outcomeForm.register('callAttempts')} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
                </FormField>
                <FormField label="Transit (mins)" error={outcomeForm.formState.errors.transitDurationMinutes?.message} htmlFor="out-mins">
                  <input id="out-mins" type="number" min={0} max={1440} {...outcomeForm.register('transitDurationMinutes')} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
                </FormField>
              </div>
              <FormField label="Failure reason (required if FAILED)" error={outcomeForm.formState.errors.failureReason?.message} htmlFor="out-reason">
                <select id="out-reason" {...outcomeForm.register('failureReason')} className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs">
                  <option value="">— Select reason —</option>
                  {DELIVERY_FAILURE_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Notes (optional)" error={outcomeForm.formState.errors.notes?.message} htmlFor="out-notes">
                <input id="out-notes" {...outcomeForm.register('notes')} placeholder="Rider feedback…" className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs" />
              </FormField>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOutcomeFor(null)} className="px-3 py-1.5 rounded-lg bg-surface-container-low text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={outcomeMutation.isPending} className="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold disabled:opacity-60">
                  {outcomeMutation.isPending ? <Spinner label="Saving…" /> : 'Save outcome'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
