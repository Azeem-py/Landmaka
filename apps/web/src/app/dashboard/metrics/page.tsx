'use client';

import React from 'react';
import { usePilotMetrics } from '@/services/dashboard/hook';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';

function fmt(value: number | undefined | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—';
  return String(value);
}

export default function PilotMetricsPage() {
  const { data: metrics, isLoading, isError, error, refetch } = usePilotMetrics();

  if (isLoading) {
    return (
      <div className="p-space-lg space-y-space-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-space-lg space-y-space-lg">
        <ErrorAlert
          title="Could not load pilot metrics"
          message={error?.message || 'Failed to load the pilot scorecard.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const hasData = metrics && (metrics.baseline.totalDeliveries > 0 || metrics.pilot.totalDeliveries > 0);
  if (!hasData) {
    return (
      <div className="p-space-lg space-y-space-lg">
        <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-xs border border-outline-variant/30">
          <h1 className="font-headline-lg text-on-surface font-semibold">Pilot SLA & Success Metrics</h1>
          <p className="font-body-md text-on-surface-variant text-sm mt-1">
            Live validation scorecard measuring delivery failure reduction, phone call elimination, and route time savings.
          </p>
        </div>
        <EmptyState
          title="No pilot data yet"
          description="Record baseline deliveries, then pilot deliveries with outcomes, to populate this scorecard."
        />
      </div>
    );
  }

  const m = metrics!;
  const minsSaved = Math.round((m.baseline.avgTransitDurationMinutes - m.pilot.avgTransitDurationMinutes) * 10) / 10;
  const maturityTotal = m.locationMaturity.totalLocations || 0;
  const trustedPct = m.locationMaturity.trustedRatePct || 0;

  return (
    <div className="p-space-lg space-y-space-lg">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-lowest p-space-lg rounded-xl shadow-xs border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-headline-lg text-on-surface font-semibold">Pilot SLA & Success Metrics</h1>
            <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-caps text-[10px] font-bold">
              PRD Section 8 Scorecard
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-sm mt-1">
            Live validation scorecard measuring delivery failure reduction, phone call elimination, and route time savings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono-sm text-xs px-2.5 py-1 rounded bg-surface-container-low border border-outline-variant/40 text-on-surface">
            {m.merchantName || 'Pilot merchant'}
          </span>
        </div>
      </div>

      {/* Primary Metrics Comparison Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
        {/* Primary Metric 1: Failed Deliveries */}
        <div className="bg-surface-container-lowest p-6 rounded-xl shadow-xs border border-outline-variant/30 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-xs text-primary font-bold">PRIMARY SUCCESS METRIC #1</span>
            <span className="px-2 py-0.5 rounded bg-tertiary/10 text-tertiary font-mono-sm text-xs font-semibold">
              ↓ {fmt(m.improvements.failedDeliveryRateReductionPct)}% Reduction
            </span>
          </div>
          <h2 className="font-headline-sm text-lg font-bold text-on-surface">
            Failed & Rescheduled Deliveries
          </h2>
          <p className="text-xs text-on-surface-variant">
            Target: ≥20% reduction in deliveries failing due to inability to locate addresses or contact customer.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 bg-surface-container-low rounded-lg space-y-1">
              <span className="text-[11px] text-on-surface-variant font-medium">Pre-Integration Baseline</span>
              <div className="font-display-lg text-2xl font-bold text-on-surface">{fmt(m.baseline.failedDeliveryRatePct)}%</div>
              <p className="text-[11px] text-on-surface-variant">{m.baseline.failedCount} failures per {m.baseline.totalDeliveries} orders</p>
            </div>
            <div className="p-3 bg-tertiary/5 border border-tertiary/30 rounded-lg space-y-1">
              <span className="text-[11px] text-tertiary font-bold">Landmaka Pilot Cohort</span>
              <div className="font-display-lg text-2xl font-bold text-tertiary">{fmt(m.pilot.failedDeliveryRatePct)}%</div>
              <p className="text-[11px] text-tertiary">{m.pilot.failedCount} failures per {m.pilot.totalDeliveries} orders</p>
            </div>
          </div>
        </div>

        {/* Primary Metric 2: Rider Call Attempts */}
        <div className="bg-surface-container-lowest p-6 rounded-xl shadow-xs border border-outline-variant/30 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-xs text-primary font-bold">PRIMARY SUCCESS METRIC #2</span>
            <span className="px-2 py-0.5 rounded bg-tertiary/10 text-tertiary font-mono-sm text-xs font-semibold">
              ↓ {fmt(m.improvements.callAttemptsReductionPct)}% Calls Eliminated
            </span>
          </div>
          <h2 className="font-headline-sm text-lg font-bold text-on-surface">
            Rider Phone Calls Per Delivery
          </h2>
          <p className="text-xs text-on-surface-variant">
            Target: Reduce repeated friction calls by equipping riders with gate colors, landmark photos, and unit directions.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 bg-surface-container-low rounded-lg space-y-1">
              <span className="text-[11px] text-on-surface-variant font-medium">Pre-Integration Baseline</span>
              <div className="font-display-lg text-2xl font-bold text-on-surface">{fmt(m.baseline.avgCallAttemptsPerDelivery)} calls</div>
              <p className="text-[11px] text-on-surface-variant">{m.baseline.totalCallAttempts} total calls</p>
            </div>
            <div className="p-3 bg-tertiary/5 border border-tertiary/30 rounded-lg space-y-1">
              <span className="text-[11px] text-tertiary font-bold">Landmaka Pilot Cohort</span>
              <div className="font-display-lg text-2xl font-bold text-tertiary">{fmt(m.pilot.avgCallAttemptsPerDelivery)} calls</div>
              <p className="text-[11px] text-tertiary">{m.pilot.totalCallAttempts} total calls</p>
            </div>
          </div>
        </div>
      </div>

      {/* Secondary Metrics Comparison Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
        {/* Secondary Metric 1: Location Maturity */}
        <div className="bg-surface-container-lowest p-6 rounded-xl shadow-xs border border-outline-variant/30 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-xs text-secondary font-bold">SECONDARY METRIC #1</span>
            <span className="px-2 py-0.5 rounded bg-tertiary/10 text-tertiary font-mono-sm text-xs font-semibold">
              {fmt(trustedPct)}% Trusted
            </span>
          </div>
          <h2 className="font-headline-sm text-lg font-bold text-on-surface">
            Location Maturity to Trusted Status
          </h2>
          <p className="text-xs text-on-surface-variant">
            PRD target: &gt;75% of captured locations reach <code>TRUSTED</code> status within 3 independent deliveries.
          </p>

          <div className="space-y-2 pt-2">
            <div className="w-full bg-surface-container-low rounded-full h-2.5 overflow-hidden">
              <div className="bg-tertiary h-2.5 rounded-full" style={{ width: `${trustedPct}%` }}></div>
            </div>
            <div className="flex items-center justify-between text-xs text-on-surface-variant font-mono-sm">
              <span>{m.locationMaturity.trustedLocations} Verified Gates of {maturityTotal}</span>
              <span className="text-on-surface font-semibold">Target: &gt;75%</span>
            </div>
          </div>
        </div>

        {/* Secondary Metric 2: Route Time Savings */}
        <div className="bg-surface-container-lowest p-6 rounded-xl shadow-xs border border-outline-variant/30 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-xs text-secondary font-bold">SECONDARY METRIC #2</span>
            <span className="px-2 py-0.5 rounded bg-tertiary/10 text-tertiary font-mono-sm text-xs font-semibold">
              {fmt(m.improvements.avgMinutesSavedPerDelivery)} Mins Saved / Stop
            </span>
          </div>
          <h2 className="font-headline-sm text-lg font-bold text-on-surface">
            Average Route Transit Duration
          </h2>
          <p className="text-xs text-on-surface-variant">
            Measured from dispatch hub release to final package drop-off using OSRM road networks vs driver guesswork.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 bg-surface-container-low rounded-lg space-y-1">
              <span className="text-[11px] text-on-surface-variant font-medium">Unassisted Routing</span>
              <div className="font-display-lg text-2xl font-bold text-on-surface">{fmt(m.baseline.avgTransitDurationMinutes)} min</div>
              <p className="text-[11px] text-on-surface-variant">Avg stop duration</p>
            </div>
            <div className="p-3 bg-primary/5 border border-primary/30 rounded-lg space-y-1">
              <span className="text-[11px] text-primary font-bold">OSRM Optimized</span>
              <div className="font-display-lg text-2xl font-bold text-primary">{fmt(m.pilot.avgTransitDurationMinutes)} min</div>
              <p className="text-[11px] text-primary">{minsSaved} mins saved per stop</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
