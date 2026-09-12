'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { MapLocation } from '@/components/MapComponent';
import type { DeliveryRecord } from '@/lib/dashboard-data';
import ImageCapturePicker from '@/components/ImageCapturePicker';
import { useLocations, useDeliveries, usePilotMetrics, useCreateLocation } from '@/services/dashboard/hook';
import { uploadMedia } from '@/services/dashboard';
import { locationFormSchema, splitPhotoValue, zodResolverFor, type LocationFormValues } from '@/services/dashboard/schemas';
import { normalizeConfidence, timeAgoSince } from '@/lib/format';
import { Spinner } from '@/components/ui/Spinner';
import { CardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField } from '@/components/ui/FormField';

// Dynamically import Leaflet map component (SSR safe)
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

export default function DashboardOverviewPage() {
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d'>('today');

  // Filters
  const [tableSearch, setTableSearch] = useState('');
  const [confidenceFilter, setConfidenceFilter] = useState<'ALL' | 'TRUSTED' | 'UNVERIFIED' | 'FLAGGED'>('ALL');
  const [selectedMapLocationId] = useState<string | null>(null);

  // Quick Action Modals
  const [isCaptureModalOpen, setIsCaptureModalOpen] = useState(false);
  const [capturePhotoUrl, setCapturePhotoUrl] = useState('');

  const {
    register: registerCapture,
    handleSubmit: handleSubmitCapture,
    reset: resetCapture,
    formState: { errors: captureErrors },
  } = useForm<LocationFormValues>({ resolver: zodResolverFor(locationFormSchema) });

  // TanStack Query Hooks
  const { data: serverLocations, isLoading: locationsLoading, isError: locationsError, error: locationsErrorObj, refetch: refetchLocations } = useLocations();
  const { data: serverDeliveries, isLoading: deliveriesLoading, isError: deliveriesError, error: deliveriesErrorObj, refetch: refetchDeliveries } = useDeliveries();
  const { data: serverPilotMetrics, isLoading: metricsLoading, isError: metricsError, error: metricsErrorObj, refetch: refetchMetrics } = usePilotMetrics();
  const createLocationMutation = useCreateLocation();
  const isSavingLocation = createLocationMutation.isPending;
  const dataError = locationsErrorObj || deliveriesErrorObj || metricsErrorObj;
  const refetchAll = () => {
    refetchLocations();
    refetchDeliveries();
    refetchMetrics();
  };

  // Real data (no mock fallbacks — empty states render when there is no data)
  const locations: MapLocation[] = useMemo(() => {
    if (!serverLocations) return [];
    return serverLocations.map((loc) => ({
      id: loc.id,
      latitude: loc.latitude,
      longitude: loc.longitude,
      landmarkText: loc.landmarkText || 'Captured Location',
      gateDescription: loc.gateDescription,
      status: loc.status as MapLocation['status'],
      // MapComponent expects a 0..1 fraction (it multiplies by 100 for display).
      confidenceScore: typeof loc.confidenceScore === 'number' && loc.confidenceScore <= 1 ? loc.confidenceScore : (normalizeConfidence(loc.confidenceScore) ?? 0) / 100,
    }));
  }, [serverLocations]);

  const deliveries: DeliveryRecord[] = useMemo(() => {
    if (!serverDeliveries) return [];
    return serverDeliveries.map((d) => {
      const confidence = normalizeConfidence(d.location?.confidenceScore);
      return {
        id: d.id,
        trackingReference: d.trackingReference || d.id,
        recipientName: d.recipientName || 'Recipient',
        landmarkText: d.location?.landmarkText || 'No linked location',
        gateDescription: 'Standard gate entrance',
        latitude: d.location?.latitude ?? 0,
        longitude: d.location?.longitude ?? 0,
        riderName: d.recipientPhone || 'No contact',
        riderVehicle: d.isBaseline ? 'Baseline cohort' : 'Pilot cohort',
        status: (d.status === 'IN_TRANSIT' ? 'EN_ROUTE' : d.status === 'PENDING' || d.status === 'DISPATCHED' ? 'ASSIGNED' : d.status) as DeliveryRecord['status'],
        confidenceScore: confidence ?? 0,
        statusCategory: (d.status === 'FAILED' ? 'FLAGGED' : confidence !== null && confidence >= 80 ? 'TRUSTED' : 'UNVERIFIED') as DeliveryRecord['statusCategory'],
        timeAgo: timeAgoSince(d.createdAt),
        callAttempts: d.callAttempts || 0,
        podPhotoUrl: undefined,
        otpVerified: undefined,
      };
    });
  }, [serverDeliveries]);

  const pilotMetrics = serverPilotMetrics ?? null;

  const mapOrigin = useMemo(() => {
    if (locations.length > 0) {
      return {
        latitude: locations[0].latitude,
        longitude: locations[0].longitude,
        label: locations[0].landmarkText || 'Primary Fleet Dispatch Point',
      };
    }
    return { latitude: 6.4474, longitude: 3.4731, label: 'Lagos Fleet Operations' };
  }, [locations]);

  const handleSaveLocation = async (values: LocationFormValues) => {
    let finalPhotoUrl = values.photoUrl?.trim() || capturePhotoUrl;
    const { hosted, isLocalOnly } = splitPhotoValue(finalPhotoUrl);
    if (isLocalOnly && finalPhotoUrl.startsWith('data:')) {
      try {
        const uploaded = await uploadMedia({ data: finalPhotoUrl });
        if (uploaded?.url) finalPhotoUrl = uploaded.url;
      } catch {
        // Fallback
      }
    } else if (hosted) {
      finalPhotoUrl = hosted;
    }

    createLocationMutation.mutate(
      {
        landmarkText: values.landmarkText.trim(),
        gateDescription: values.gateDescription?.trim() || undefined,
        unitPath: values.unitPath?.trim() || undefined,
        latitude: values.latitude,
        longitude: values.longitude,
        contactName: values.contactName?.trim() || undefined,
        contactPhone: values.contactPhone?.trim() || undefined,
        photoUrl: finalPhotoUrl || undefined,
      },
      {
        onSuccess: () => {
          toast.success('Location captured successfully.');
          resetCapture();
          setCapturePhotoUrl('');
          setIsCaptureModalOpen(false);
        },
        onError: (err) => {
          toast.error(err.message || 'Failed to capture location.');
        },
      }
    );
  };

  const filteredDeliveries = useMemo(() => {
    return deliveries.filter((item) => {
      const matchesSearch =
        !tableSearch ||
        item.trackingReference.toLowerCase().includes(tableSearch.toLowerCase()) ||
        item.recipientName.toLowerCase().includes(tableSearch.toLowerCase()) ||
        item.landmarkText.toLowerCase().includes(tableSearch.toLowerCase()) ||
        item.riderName.toLowerCase().includes(tableSearch.toLowerCase());

      const matchesConfidence =
        confidenceFilter === 'ALL' || item.statusCategory === confidenceFilter;

      return matchesSearch && matchesConfidence;
    });
  }, [deliveries, tableSearch, confidenceFilter]);

  return (
    <div className="p-space-lg space-y-space-lg">
      {/* Top Action & Context Banner */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-space-md bg-surface-container-lowest p-space-lg rounded-xl shadow-sm border border-outline-variant/30">
        <div className="space-y-1">
          <div className="flex items-center gap-space-sm flex-wrap">
            <h1 className="font-headline-lg text-headline-sm xl:text-headline-lg text-on-surface tracking-tight font-semibold">
              Lagos Metropolitan Dispatch Hub
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-tertiary/10 text-tertiary font-label-caps">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-ping"></span>
              Live OSRM Engine
            </span>
            <span className="font-mono-sm text-mono-sm text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded">
              HUB-LOS-01
            </span>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Real-time dispatch overview • <span className="font-mono-md text-on-surface font-semibold">{deliveries.length} deliveries</span> • <span className="font-mono-md text-on-surface font-semibold">{locations.length} captured locations</span>
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-space-sm flex-wrap">
          <div className="flex items-center bg-surface-container-low rounded-lg p-1 border border-outline-variant/30">
            <button
              onClick={() => setDateRange('today')}
              className={`px-3 py-1 font-label-caps rounded-md transition-all ${
                dateRange === 'today'
                  ? 'bg-surface-container-lowest text-primary font-semibold shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setDateRange('7d')}
              className={`px-3 py-1 font-label-caps rounded-md transition-all ${
                dateRange === '7d'
                  ? 'bg-surface-container-lowest text-primary font-semibold shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Last 7d
            </button>
            <button
              onClick={() => setDateRange('30d')}
              className={`px-3 py-1 font-label-caps rounded-md transition-all ${
                dateRange === '30d'
                  ? 'bg-surface-container-lowest text-primary font-semibold shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              30d
            </button>
          </div>

          <Link
            href="/dashboard/routes"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-container font-body-sm transition-colors shadow-xs font-medium"
          >
            <span className="material-symbols-outlined text-[16px]">alt_route</span>
            <span>Route Optimizer</span>
          </Link>

          <Link
            href="/dashboard/proof-of-delivery"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface font-body-sm transition-colors shadow-xs font-medium border border-outline-variant/40"
          >
            <span className="material-symbols-outlined text-[16px] text-tertiary">verified</span>
            <span>Log POD</span>
          </Link>

          <button
            onClick={() => setIsCaptureModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-body-sm font-medium shadow-xs transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">add_location_alt</span>
            <span>Capture Location</span>
          </button>
        </div>
      </div>

      {(locationsError || deliveriesError || metricsError) && (
        <ErrorAlert
          title="Some dashboard data could not be loaded"
          message={dataError?.message || 'Failed to load dashboard data.'}
          onRetry={refetchAll}
        />
      )}

      {/* 6 KPI Metrics Grid */}
      {metricsLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-space-md">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-space-md">
        {/* Metric 1: Total Deliveries */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 flex flex-col justify-between space-y-space-sm hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Total Deliveries</span>
            <span className="material-symbols-outlined text-primary text-[18px] bg-primary/10 p-1 rounded-md">
              local_shipping
            </span>
          </div>
          <div>
            <div className="font-display-lg text-display-lg text-on-surface font-bold leading-none tracking-tight">
              {pilotMetrics ? pilotMetrics.pilot.totalDeliveries : '0'}
            </div>
            <div className="flex items-center gap-1 mt-1.5 font-mono-sm text-mono-sm text-tertiary">
              <span className="material-symbols-outlined text-[14px]">local_shipping</span>
              <span>{deliveries.length} tracked</span>
              <span className="text-on-surface-variant font-body-sm text-[11px] ml-1">in pilot cohort</span>
            </div>
          </div>
          <svg className="w-full h-5 text-primary" fill="none" viewBox="0 0 100 20">
            <path
              d="M0 16 Q 15 12, 30 14 T 60 7 T 85 10 T 100 3"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
            />
            <path
              d="M0 16 Q 15 12, 30 14 T 60 7 T 85 10 T 100 3 L 100 20 L 0 20 Z"
              fill="currentColor"
              fillOpacity="0.08"
            />
          </svg>
        </div>

        {/* Metric 2: Success SLA */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 flex flex-col justify-between space-y-space-sm hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Success SLA</span>
            <span className="material-symbols-outlined text-tertiary text-[18px] bg-tertiary/10 p-1 rounded-md">
              check_circle
            </span>
          </div>
          <div>
            <div className="font-display-lg text-display-lg text-on-surface font-bold leading-none tracking-tight">
              {pilotMetrics ? pilotMetrics.pilot.deliveredCount : '0'}
            </div>
            <div className="flex items-center gap-1 mt-1.5 font-mono-sm text-mono-sm text-tertiary font-semibold">
              <span>
                {pilotMetrics && pilotMetrics.pilot.totalDeliveries > 0
                  ? `${Math.round((pilotMetrics.pilot.deliveredCount / pilotMetrics.pilot.totalDeliveries) * 1000) / 10}% SLA rate`
                  : 'Active Operations'}
              </span>
            </div>
          </div>
          <div className="w-full bg-surface-container-low rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-tertiary h-1.5 rounded-full transition-all duration-500"
              style={{
                width: `${
                  pilotMetrics && pilotMetrics.pilot.totalDeliveries > 0
                    ? Math.min(100, Math.round((pilotMetrics.pilot.deliveredCount / pilotMetrics.pilot.totalDeliveries) * 100))
                    : 100
                }%`,
              }}
            ></div>
          </div>
        </div>

        {/* Metric 3: Failed Deliveries */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 flex flex-col justify-between space-y-space-sm hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Failed / Aborted</span>
            <span className="material-symbols-outlined text-error text-[18px] bg-error-container/40 p-1 rounded-md">
              warning
            </span>
          </div>
          <div>
            <div className="font-display-lg text-display-lg text-on-surface font-bold leading-none tracking-tight">
              {pilotMetrics ? pilotMetrics.pilot.failedCount : '—'}
            </div>
            <div className="flex items-center gap-1 mt-1.5 font-mono-sm text-mono-sm text-tertiary">
              <span className="material-symbols-outlined text-[14px]">arrow_downward</span>
              <span>↓ {pilotMetrics ? pilotMetrics.improvements.failedDeliveryRateReductionPct : '—'}%</span>
              <span className="text-on-surface-variant font-body-sm text-[11px]">vs baseline</span>
            </div>
          </div>
          <p className="font-body-sm text-body-sm text-on-surface-variant text-[11px] leading-tight">
            PRD target: -20% failed runs
          </p>
        </div>

        {/* Metric 4: Avg Delivery Time */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 flex flex-col justify-between space-y-space-sm hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Avg Delivery Time</span>
            <span className="material-symbols-outlined text-secondary text-[18px] bg-secondary-container p-1 rounded-md">
              schedule
            </span>
          </div>
          <div>
            <div className="font-display-lg text-display-lg text-on-surface font-bold leading-none tracking-tight">
              {pilotMetrics ? pilotMetrics.pilot.avgTransitDurationMinutes : '—'}{' '}
              <span className="font-body-md text-base text-on-surface-variant font-normal">min</span>
            </div>
            <div className="flex items-center gap-1 mt-1.5 font-mono-sm text-mono-sm text-tertiary">
              <span className="material-symbols-outlined text-[14px]">speed</span>
              <span>-{pilotMetrics ? pilotMetrics.improvements.avgMinutesSavedPerDelivery : '—'} mins saved</span>
            </div>
          </div>
          <p className="font-body-sm text-body-sm text-on-surface-variant text-[11px] leading-tight">
            via OSRM auto-sequencing
          </p>
        </div>

        {/* Metric 5: Rider Call Rate */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 flex flex-col justify-between space-y-space-sm hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Rider Call Rate</span>
            <span className="material-symbols-outlined text-primary text-[18px] bg-primary/10 p-1 rounded-md">
              call
            </span>
          </div>
          <div>
            <div className="font-display-lg text-display-lg text-on-surface font-bold leading-none tracking-tight">
              {pilotMetrics ? pilotMetrics.pilot.avgCallAttemptsPerDelivery : '—'}{' '}
              <span className="font-body-md text-base text-on-surface-variant font-normal">calls</span>
            </div>
            <div className="flex items-center gap-1 mt-1.5 font-mono-sm text-mono-sm text-tertiary font-medium">
              <span>
                {pilotMetrics
                  ? `↓ ${pilotMetrics.improvements.callAttemptsReductionPct}% calls`
                  : 'No data yet'}
              </span>
            </div>
          </div>
          <p className="font-body-sm text-body-sm text-on-surface-variant text-[11px] leading-tight">
            via structured gate metadata
          </p>
        </div>

        {/* Metric 6: Trusted Coordinates */}
        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 flex flex-col justify-between space-y-space-sm hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Trusted Coordinates</span>
            <span className="material-symbols-outlined text-tertiary text-[18px] bg-tertiary/10 p-1 rounded-md">
              verified
            </span>
          </div>
          <div>
            <div className="font-display-lg text-display-lg text-on-surface font-bold leading-none tracking-tight">
              {pilotMetrics ? `${pilotMetrics.locationMaturity.trustedRatePct}%` : '—'}
            </div>
            <div className="flex items-center gap-1 mt-1.5 font-mono-sm text-mono-sm text-on-surface-variant">
              <span className="font-semibold text-on-surface">
                {pilotMetrics ? pilotMetrics.locationMaturity.trustedLocations : '—'}
              </span>{' '}
              verified gates
            </div>
          </div>
          <div className="w-full bg-surface-container-low rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-tertiary h-1.5 rounded-full"
              style={{ width: `${pilotMetrics ? pilotMetrics.locationMaturity.trustedRatePct : 0}%` }}
            ></div>
          </div>
        </div>
      </div>
      )}

      {/* Interactive Lagos Map Canvas & Live Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg">
        {/* Map Canvas (8 Columns) */}
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 flex flex-col overflow-hidden relative min-h-[520px]">
          {/* Map Header Overlay */}
          <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none gap-2">
            <div className="pointer-events-auto flex items-center gap-1.5 bg-surface-container-lowest/95 backdrop-blur-md px-3 py-1.5 rounded-lg shadow-xs border border-outline-variant/40">
              <span className="material-symbols-outlined text-[18px] text-primary">map</span>
              <span className="text-xs font-semibold text-on-surface">Live Lagos Fleet Infrastructure Map</span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1 bg-surface-container-lowest/95 backdrop-blur-md p-1 rounded-lg shadow-xs border border-outline-variant/40">
              <div className="flex items-center gap-1 px-2 py-0.5">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                <span className="font-mono-sm text-mono-sm text-on-surface font-medium">
                  {locations.length} Captured Pins
                </span>
              </div>
            </div>
          </div>

          {/* Map Body: Live Leaflet OpenStreetMap */}
          <div className="relative w-full flex-1 min-h-[480px]">
            <MapComponent
              locations={locations.length > 0 ? locations : deliveries
                .filter((d) => d.latitude !== 0 && d.longitude !== 0)
                .map((d) => ({
                  id: d.id,
                  latitude: d.latitude,
                  longitude: d.longitude,
                  landmarkText: d.landmarkText,
                  gateDescription: d.gateDescription,
                  confidenceScore: d.confidenceScore / 100,
                  status: d.statusCategory,
                  contactName: d.recipientName,
                }))}
              origin={mapOrigin}
              selectedLocationId={selectedMapLocationId}
            />
          </div>
        </div>

        {/* Right Side: Recent Activity & Location Maturity (4 Columns) */}
        <div className="lg:col-span-4 flex flex-col space-y-space-md">
          {/* Recent Deliveries (real data) */}
          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 space-y-space-md flex-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                <h2 className="font-headline-sm text-base text-on-surface font-semibold">
                  Recent Deliveries
                </h2>
              </div>
              <Link href="/dashboard/deliveries" className="font-mono-sm text-mono-sm text-primary font-semibold">
                View all →
              </Link>
            </div>

            {deliveriesLoading ? (
              <div className="space-y-2">
                <div className="animate-pulse rounded-md bg-slate-200/80 h-16" />
                <div className="animate-pulse rounded-md bg-slate-200/80 h-16" />
                <div className="animate-pulse rounded-md bg-slate-200/80 h-16" />
              </div>
            ) : deliveries.length === 0 ? (
              <EmptyState
                title="No deliveries yet"
                description="Register deliveries to see live dispatch activity here."
              />
            ) : (
              <div className="space-y-space-xs">
                {deliveries.slice(0, 3).map((d) => (
                  <div key={d.id} className="p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-sm text-mono-sm font-semibold text-primary">#{d.id}</span>
                      <span className="font-label-caps text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold">
                        {d.status}
                      </span>
                    </div>
                    <p className="font-body-sm text-[12px] text-on-surface font-medium">
                      {d.landmarkText} • {d.recipientName}
                    </p>
                    <div className="flex items-center justify-between text-on-surface-variant text-[11px] font-mono-sm">
                      <span>{d.trackingReference}</span>
                      <span>{d.timeAgo}</span>
                    </div>
                  </div>
                ))}
                <Link
                  href="/dashboard/corrections"
                  className="block p-space-sm rounded-lg bg-error-container/20 hover:bg-error-container/30 transition-colors border border-error-container/60 text-[12px] text-on-surface font-medium"
                >
                  Review location corrections →
                </Link>
              </div>
            )}
          </div>

          {/* Location Maturity (real data) */}
          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-xs border border-outline-variant/30 space-y-space-md">
            <div className="flex items-center justify-between">
              <h3 className="font-headline-sm text-base text-on-surface font-semibold">
                Location Maturity
              </h3>
              <span className="font-label-caps px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed font-bold">
                {pilotMetrics ? `${pilotMetrics.locationMaturity.trustedRatePct}% TRUSTED` : 'NO DATA'}
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-body-sm text-body-sm">
                <span className="text-on-surface-variant">Captured locations</span>
                <span className="font-mono-sm text-mono-sm font-semibold text-on-surface">
                  {pilotMetrics ? `${pilotMetrics.locationMaturity.trustedLocations} trusted / ${pilotMetrics.locationMaturity.totalLocations} total` : '—'}
                </span>
              </div>
              <div className="w-full flex h-2 rounded-full overflow-hidden bg-surface-container-low">
                <div
                  className="bg-tertiary h-full"
                  style={{ width: `${pilotMetrics ? pilotMetrics.locationMaturity.trustedRatePct : 0}%` }}
                ></div>
              </div>
              <p className="text-[11px] text-on-surface-variant">
                {pilotMetrics ? `${pilotMetrics.locationMaturity.unverifiedLocations} locations awaiting verification.` : 'Capture locations to build maturity data.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Real-time Delivery Activity Table */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden flex flex-col space-y-space-md p-space-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
          <div className="flex items-center gap-space-sm flex-1 max-w-md">
            <div className="relative w-full">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                search
              </span>
              <input
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 bg-surface-container-low text-on-surface placeholder:text-on-surface-variant text-body-sm rounded-lg focus:outline-none focus:bg-surface-container-lowest focus:ring-1 focus:ring-primary transition-all border border-outline-variant/40"
                placeholder="Filter deliveries by recipient, address landmark, rider..."
                type="text"
              />
            </div>
          </div>

          <div className="flex items-center gap-space-sm">
            <div className="flex items-center gap-1 px-2.5 py-1 bg-surface-container-low rounded-lg text-on-surface font-body-sm border border-outline-variant/40">
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant">filter_list</span>
              <select
                value={confidenceFilter}
                onChange={(e) => setConfidenceFilter(e.target.value as 'ALL' | 'TRUSTED' | 'UNVERIFIED' | 'FLAGGED')}
                className="bg-transparent border-none outline-none font-medium cursor-pointer text-primary"
              >
                <option value="ALL">All Confidences</option>
                <option value="TRUSTED">Trusted (≥80%)</option>
                <option value="UNVERIFIED">Unverified (&lt;80%)</option>
                <option value="FLAGGED">Flagged / Conflicts</option>
              </select>
            </div>
            <Link
              href="/dashboard/deliveries"
              className="text-primary font-body-sm hover:underline font-medium text-xs px-2 py-1"
            >
              View Full Dispatch Table →
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          {deliveriesLoading || locationsLoading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : filteredDeliveries.length === 0 && !deliveriesError && !locationsError ? (
            <EmptyState
              title={deliveries.length === 0 ? 'No deliveries yet' : 'No deliveries match your filters'}
              description={
                deliveries.length === 0
                  ? 'Register deliveries from the Deliveries page to populate this overview.'
                  : 'Try a different search term or confidence filter.'
              }
              action={
                deliveries.length === 0 ? (
                  <Link
                    href="/dashboard/deliveries"
                    className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                  >
                    Go to Deliveries
                  </Link>
                ) : undefined
              }
            />
          ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low font-label-caps text-label-caps text-on-surface-variant">
                <th className="py-2.5 px-3 rounded-l-lg">DELIVERY ID</th>
                <th className="py-2.5 px-3">RECIPIENT & DESTINATION METADATA</th>
                <th className="py-2.5 px-3">ASSIGNED RIDER</th>
                <th className="py-2.5 px-3">STATUS</th>
                <th className="py-2.5 px-3">GEO-CONFIDENCE</th>
                <th className="py-2.5 px-3">TIMELAPSE</th>
                <th className="py-2.5 px-3 text-right rounded-r-lg">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-low font-body-sm">
              {filteredDeliveries.map((item) => (
                <tr
                  key={item.id}
                  className={`hover:bg-surface-container-low/60 transition-colors group ${
                    item.statusCategory === 'FLAGGED' ? 'bg-error-container/10' : ''
                  }`}
                >
                  <td className="py-3 px-3">
                    <span
                      className={`font-mono-md text-mono-md font-semibold ${
                        item.statusCategory === 'FLAGGED' ? 'text-error' : 'text-primary'
                      }`}
                    >
                      #{item.id}
                    </span>
                  </td>

                  <td className="py-3 px-3 max-w-xs">
                    <div className="flex flex-col">
                      <span className="font-medium text-on-surface font-body-md">{item.recipientName}</span>
                      <span className="text-on-surface-variant text-[11px] truncate">{item.landmarkText}</span>
                      {item.gateDescription && (
                        <span className="text-secondary text-[10px] truncate">{item.gateDescription}</span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-mono-sm text-[10px] font-bold">
                        {item.riderName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-on-surface font-medium">{item.riderName}</span>
                        <span className="text-[10px] text-on-surface-variant">{item.riderVehicle}</span>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-3">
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
                        FAILED (RIDER LOOP)
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-3">
                    {item.statusCategory === 'TRUSTED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-tertiary/10 text-tertiary font-mono-sm text-[11px] font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-tertiary"></span> {item.confidenceScore}% Trusted
                      </span>
                    )}
                    {item.statusCategory === 'UNVERIFIED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#fffbeb] text-[#92400e] font-mono-sm text-[11px] font-medium border border-amber-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#d97706]"></span> {item.confidenceScore}% Unverified
                      </span>
                    )}
                    {item.statusCategory === 'FLAGGED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-error-container text-on-error-container font-mono-sm text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-error"></span> {item.confidenceScore}% Conflict Flag
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-3 font-mono-sm text-mono-sm text-on-surface-variant">
                    {item.timeAgo}
                  </td>

                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {item.statusCategory === 'FLAGGED' ? (
                        <Link
                          href="/dashboard/corrections"
                          className="px-2 py-1 rounded bg-error-container text-on-error-container hover:bg-error/20 font-label-caps transition-colors font-bold"
                        >
                          Resolve
                        </Link>
                      ) : (
                        <Link
                          href="/dashboard/deliveries"
                          className="px-2 py-1 rounded bg-surface-container-low hover:bg-surface-container text-primary font-label-caps transition-colors font-semibold"
                        >
                          Details
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </div>
      </div>

      {/* Quick Location Capture Modal */}
      {isCaptureModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-6 max-w-lg w-full shadow-xl space-y-4 text-on-surface">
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
                    PRD FR1-FR3: Drop pin + landmark text + structured access fields
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCaptureModalOpen(false)}
                className="p-1 rounded hover:bg-surface-container-low text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmitCapture(handleSaveLocation)} className="space-y-3 font-body-sm">
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Latitude *" error={captureErrors.latitude?.message} htmlFor="ov-lat">
                  <input
                    id="ov-lat"
                    type="number"
                    step="any"
                    placeholder="6.4474"
                    {...registerCapture('latitude')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Longitude *" error={captureErrors.longitude?.message} htmlFor="ov-lng">
                  <input
                    id="ov-lng"
                    type="number"
                    step="any"
                    placeholder="3.4842"
                    {...registerCapture('longitude')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <FormField label="Landmark Description *" error={captureErrors.landmarkText?.message} htmlFor="ov-landmark">
                <input
                  id="ov-landmark"
                  type="text"
                  placeholder="e.g. Beside Central Mosque, Yellow Gate, Surulere"
                  {...registerCapture('landmarkText')}
                  className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Gate Description" error={captureErrors.gateDescription?.message} htmlFor="ov-gate">
                  <input
                    id="ov-gate"
                    type="text"
                    placeholder="e.g. Yellow double gate"
                    {...registerCapture('gateDescription')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Unit Path / Floor" error={captureErrors.unitPath?.message} htmlFor="ov-unit">
                  <input
                    id="ov-unit"
                    type="text"
                    placeholder="e.g. Flat 3, 2nd floor"
                    {...registerCapture('unitPath')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Contact Recipient" error={captureErrors.contactName?.message} htmlFor="ov-contact">
                  <input
                    id="ov-contact"
                    type="text"
                    placeholder="e.g. Musa Ibrahim"
                    {...registerCapture('contactName')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
                <FormField label="Contact Phone" error={captureErrors.contactPhone?.message} htmlFor="ov-phone">
                  <input
                    id="ov-phone"
                    type="tel"
                    placeholder="e.g. +234 802 000 0000"
                    {...registerCapture('contactPhone')}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <div>
                <ImageCapturePicker
                  value={capturePhotoUrl}
                  onChange={setCapturePhotoUrl}
                  label="Entrance / Gate Photo (Pick from device or use camera)"
                />
                <FormField label="Or paste a hosted photo URL (https)" error={captureErrors.photoUrl?.message} htmlFor="ov-photo-url">
                  <input
                    id="ov-photo-url"
                    type="url"
                    placeholder="https://…"
                    {...registerCapture('photoUrl')}
                    className="mt-2 w-full px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </FormField>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => setIsCaptureModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingLocation}
                  className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-medium transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingLocation && <Spinner />}
                  <span>Save Location</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
