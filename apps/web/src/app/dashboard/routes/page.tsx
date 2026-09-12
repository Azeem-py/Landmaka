'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { SequencedRouteStop } from '@/components/MapComponent';
import { useLocations, useOptimizeRoute } from '@/services/dashboard/hook';
import { routeOptimizeFormSchema, zodResolverFor, type RouteOptimizeFormValues } from '@/services/dashboard/schemas';
import { normalizeConfidence } from '@/lib/format';
import { Spinner } from '@/components/ui/Spinner';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField } from '@/components/ui/FormField';

const MapComponent = dynamic(() => import('@/components/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[500px] bg-[#0b1424] rounded-xl flex items-center justify-center text-slate-400">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="font-mono-sm text-[12px] text-slate-400">Loading Lagos OpenStreetMap View...</span>
      </div>
    </div>
  ),
});

export default function RouteOptimizerPage() {
  const { data: serverLocations, isLoading, isError, error, refetch } = useLocations();
  const optimizeRouteMutation = useOptimizeRoute();
  const isOptimizing = optimizeRouteMutation.isPending;

  const availableLocations = useMemo(() => {
    if (!serverLocations) return [];
    return serverLocations.map((l) => ({
      id: l.id,
      latitude: l.latitude,
      longitude: l.longitude,
      landmarkText: l.landmarkText || 'Delivery Drop',
      gateDescription: l.gateDescription || '',
      contactName: l.contactName || '',
      confidenceScore: normalizeConfidence(l.confidenceScore) ?? 0,
      status: l.status,
    }));
  }, [serverLocations]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RouteOptimizeFormValues>({
    resolver: zodResolverFor(routeOptimizeFormSchema),
    defaultValues: { originLatitude: 6.5954, originLongitude: 3.3431, originLabel: 'Fleet Dispatch Hub', roundTrip: false },
  });

  const hasInitializedOriginRef = React.useRef(false);

  // Dynamically populate route origin once on initial mount from merchant's active captured location
  React.useEffect(() => {
    if (!hasInitializedOriginRef.current && availableLocations.length > 0) {
      const first = availableLocations[0];
      setValue('originLatitude', first.latitude);
      setValue('originLongitude', first.longitude);
      setValue('originLabel', first.landmarkText || 'Primary Fleet Hub');
      hasInitializedOriginRef.current = true;
    }
  }, [availableLocations, setValue]);

  const [manualIds, setManualIds] = useState<string[] | null>(null);
  const [orderedStops, setOrderedStops] = useState<SequencedRouteStop[]>([]);
  const selectedIds = useMemo(
    () =>
      manualIds ?? availableLocations.slice(0, Math.min(4, availableLocations.length)).map((l) => l.id),
    [manualIds, availableLocations],
  );
  const [totalKm, setTotalKm] = useState<number | null>(null);
  const [totalMins, setTotalMins] = useState<number | null>(null);
  const [optimizationNotice, setOptimizationNotice] = useState<string | null>(null);
  const [optimizationError, setOptimizationError] = useState<string | null>(null);

  const toggleStopSelection = (id: string) => {
    setManualIds((prev) => {
      const current = prev ?? availableLocations.slice(0, Math.min(4, availableLocations.length)).map((l) => l.id);
      return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    });
  };

  const handleOptimize = (values: RouteOptimizeFormValues) => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one stop to optimize.');
      return;
    }
    setOptimizationNotice(null);
    setOptimizationError(null);

    const stopsToOptimize = availableLocations
      .filter((l) => selectedIds.includes(l.id))
      .map((l) => ({
        id: l.id,
        latitude: l.latitude,
        longitude: l.longitude,
        label: l.contactName || l.landmarkText,
        notes: l.gateDescription,
      }));

    optimizeRouteMutation.mutate(
      {
        origin: {
          latitude: values.originLatitude,
          longitude: values.originLongitude,
          label: values.originLabel?.trim() || undefined,
        },
        stops: stopsToOptimize,
        roundTrip: values.roundTrip ?? false,
      },
      {
        onSuccess: (data) => {
          setOrderedStops((data.orderedStops as SequencedRouteStop[]) || []);
          setTotalKm(Math.round(data.totalDistanceMeters / 100) / 10);
          setTotalMins(Math.round(data.totalDurationSeconds / 60));
          setOptimizationNotice(`OSRM road optimization completed: ${data.orderedStops?.length || 0} stops sequenced!`);
          toast.success('Route optimized.');
        },
        onError: (err) => {
          setOptimizationError(err.message || 'Route optimization failed.');
          toast.error(err.message || 'Route optimization failed.');
        },
      }
    );
  };

  return (
    <div className="p-space-lg space-y-space-lg">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-lowest p-space-lg rounded-xl shadow-xs border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-headline-lg text-on-surface font-semibold">Dispatch Route Optimizer</h1>
            <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-caps text-[10px]">
              PRD Flow B (FR4-FR6)
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-sm mt-1">
            OpenStreetMap road-network sequence optimization for dispatch stops, minimizing transit duration.
          </p>
        </div>
      </div>

      {isError ? (
        <ErrorAlert
          title="Could not load locations"
          message={error?.message || 'Failed to load stored locations for routing.'}
          onRetry={() => refetch()}
        />
      ) : null}
      {optimizationError ? <ErrorAlert title="Optimization failed" message={optimizationError} /> : null}

      {optimizationNotice && (
        <div className="p-3 bg-tertiary/10 border border-tertiary/30 rounded-lg text-tertiary text-xs font-medium flex items-center gap-2">
          <span className="material-symbols-outlined text-[16px]">check_circle</span>
          <span>{optimizationNotice}</span>
        </div>
      )}

      {/* Grid: Left Controls (5 cols) + Right Map (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg">
        {/* Left Stops Selector & Result Panel */}
        <div className="lg:col-span-5 space-y-space-md">
          {/* Origin Hub */}
          <form
            onSubmit={handleSubmit(handleOptimize)}
            className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 space-y-2"
          >
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              DISPATCH ORIGIN (HUB-LOS-01)
            </span>
            <FormField label="Origin label" error={errors.originLabel?.message} htmlFor="rt-label">
              <input
                id="rt-label"
                type="text"
                {...register('originLabel')}
                className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface text-xs focus:outline-none focus:ring-1 focus:ring-primary font-medium"
              />
            </FormField>
            <div className="grid grid-cols-2 gap-2">
              <FormField label="Origin latitude" error={errors.originLatitude?.message} htmlFor="rt-lat">
                <input
                  id="rt-lat"
                  type="number"
                  step="any"
                  {...register('originLatitude')}
                  className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface text-xs font-mono-sm"
                />
              </FormField>
              <FormField label="Origin longitude" error={errors.originLongitude?.message} htmlFor="rt-lng">
                <input
                  id="rt-lng"
                  type="number"
                  step="any"
                  {...register('originLongitude')}
                  className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface text-xs font-mono-sm"
                />
              </FormField>
            </div>
            <label className="flex items-center gap-1.5 cursor-pointer text-xs text-on-surface">
              <input type="checkbox" {...register('roundTrip')} className="rounded text-primary focus:ring-primary" />
              <span>Round Trip</span>
            </label>
            <button
              type="submit"
              disabled={isOptimizing || selectedIds.length === 0}
              className="flex w-full items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-body-sm font-medium shadow-xs transition-all disabled:opacity-50"
            >
              {isOptimizing ? (
                <Spinner label="Optimizing…" />
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]">alt_route</span>
                  <span>Execute OSRM Optimization</span>
                </>
              )}
            </button>
          </form>

          {/* Select Stops from Stored Locations */}
          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-label-caps text-[10px] text-on-surface-variant">
                SELECT STOPS TO SEQUENCE ({selectedIds.length} of {availableLocations.length})
              </span>
            </div>

            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : availableLocations.length === 0 ? (
              <EmptyState
                title="No stored locations"
                description="Capture locations first, then return here to sequence a route."
              />
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {availableLocations.map((loc) => {
                  const isSelected = selectedIds.includes(loc.id);
                  return (
                    <div
                      key={loc.id}
                      onClick={() => toggleStopSelection(loc.id)}
                      className={`p-2.5 rounded-lg border cursor-pointer transition-all flex items-start gap-2.5 ${
                        isSelected
                          ? 'bg-primary/5 border-primary/40'
                          : 'bg-surface-container-low border-outline-variant/30 hover:bg-surface-container'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className="mt-0.5 rounded text-primary focus:ring-primary"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-xs text-on-surface truncate">
                            {loc.contactName || loc.id}
                          </span>
                          <span className="font-mono-sm text-[10px] px-1.5 py-0.2 rounded bg-tertiary/10 text-tertiary font-medium">
                            {loc.confidenceScore}%
                          </span>
                        </div>
                        <p className="text-[11px] text-on-surface-variant truncate mt-0.5">{loc.landmarkText}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sequenced Results Card */}
          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 space-y-3">
            <div className="flex items-center justify-between border-b border-outline-variant/30 pb-2">
              <span className="font-label-caps text-[10px] text-on-surface-variant">OPTIMIZED VISITING ORDER</span>
              <div className="flex items-center gap-3 font-mono-sm text-xs">
                <span className="text-primary font-semibold">{totalKm !== null ? `${totalKm} km` : '—'}</span>
                <span className="text-tertiary font-semibold">{totalMins !== null ? `${totalMins} min est.` : '—'}</span>
              </div>
            </div>

            {orderedStops.length === 0 ? (
              <EmptyState
                title="No optimized sequence yet"
                description="Select stops and run OSRM optimization to see the visiting order."
              />
            ) : (
              <div className="space-y-2">
                {orderedStops.map((stop) => (
                  <div
                    key={stop.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-surface-container-low border border-outline-variant/20 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-primary text-on-primary font-mono-sm text-[10px] flex items-center justify-center font-bold shrink-0">
                        {stop.sequenceIndex}
                      </span>
                      <div className="truncate">
                        <span className="font-semibold text-on-surface block truncate">{stop.label}</span>
                        <span className="text-[10px] text-on-surface-variant truncate block">{stop.notes}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono-sm text-[10px] text-on-surface-variant">
                      <span>+{(stop.durationFromPreviousSeconds / 60).toFixed(0)} min</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Map Canvas (7 cols) */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden min-h-[560px] flex flex-col">
          <div className="p-3 border-b border-outline-variant/30 flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface">Lagos Metropolitan Road Network (OSRM)</span>
            <span className="font-mono-sm text-[10px] text-on-surface-variant">CartoDB Voyager • OpenStreetMap</span>
          </div>
          <div className="flex-1 min-h-[500px]">
            <MapComponent
              locations={availableLocations.map((l) => ({
                id: l.id,
                latitude: l.latitude,
                longitude: l.longitude,
                landmarkText: l.landmarkText,
                gateDescription: l.gateDescription,
                confidenceScore: l.confidenceScore / 100,
                status: l.status,
                contactName: l.contactName,
              }))}
              origin={{ latitude: 6.5954, longitude: 3.3431, label: 'Dispatch Hub' }}
              routeStops={orderedStops}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
