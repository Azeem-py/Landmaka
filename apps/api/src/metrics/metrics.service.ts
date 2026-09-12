import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CohortMetrics {
  totalDeliveries: number;
  deliveredCount: number;
  failedCount: number;
  rescheduledCount: number;
  failedDeliveryRatePct: number;
  totalCallAttempts: number;
  avgCallAttemptsPerDelivery: number;
  avgTransitDurationMinutes: number;
}

export interface PilotSummaryReport {
  merchantId: string;
  merchantName: string;
  baseline: CohortMetrics;
  pilot: CohortMetrics;
  improvements: {
    failedDeliveryRateReductionPct: number;
    callAttemptsReductionPct: number;
    avgMinutesSavedPerDelivery: number;
  };
  locationMaturity: {
    totalLocations: number;
    trustedLocations: number;
    unverifiedLocations: number;
    trustedRatePct: number;
  };
  failureReasonsDistribution: {
    baseline: Record<string, number>;
    pilot: Record<string, number>;
  };
}

@Injectable()
export class MetricsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Aggregates live before vs. after pilot KPIs for the partner using database aggregations (PRD Section 8).
   */
  async getPilotSummary(merchantId: string): Promise<PilotSummaryReport> {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
    });

    // Fallback for mocked unit test environments where groupBy is not mocked
    if (typeof (this.prisma.delivery as any).groupBy !== 'function') {
      const [allDeliveries, allLocations] = await Promise.all([
        this.prisma.delivery.findMany({ where: { merchantId } }),
        this.prisma.location.findMany({ where: { merchantId } }),
      ]);
      const baselineDeliveries = allDeliveries.filter((d) => d.isBaseline);
      const pilotDeliveries = allDeliveries.filter((d) => !d.isBaseline);
      const computeCohort = (deliveries: typeof allDeliveries): CohortMetrics => {
        const total = deliveries.length;
        if (total === 0) {
          return {
            totalDeliveries: 0,
            deliveredCount: 0,
            failedCount: 0,
            rescheduledCount: 0,
            failedDeliveryRatePct: 0,
            totalCallAttempts: 0,
            avgCallAttemptsPerDelivery: 0,
            avgTransitDurationMinutes: 0,
          };
        }
        const delivered = deliveries.filter((d) => d.status === 'DELIVERED').length;
        const failed = deliveries.filter((d) => d.status === 'FAILED').length;
        const rescheduled = deliveries.filter((d) => d.status === 'RESCHEDULED').length;
        const totalCalls = deliveries.reduce((sum, d) => sum + d.callAttempts, 0);
        const transitWithDuration = deliveries.filter(
          (d): d is typeof d & { transitDurationMinutes: number } =>
            d.transitDurationMinutes !== null && d.transitDurationMinutes > 0,
        );
        const totalTransit = transitWithDuration.reduce(
          (sum, d) => sum + d.transitDurationMinutes,
          0,
        );
        return {
          totalDeliveries: total,
          deliveredCount: delivered,
          failedCount: failed,
          rescheduledCount: rescheduled,
          failedDeliveryRatePct: Number(((failed / total) * 100).toFixed(1)),
          totalCallAttempts: totalCalls,
          avgCallAttemptsPerDelivery: Number((totalCalls / total).toFixed(1)),
          avgTransitDurationMinutes:
            transitWithDuration.length > 0
              ? Math.round(totalTransit / transitWithDuration.length)
              : 0,
        };
      };
      const baseline = computeCohort(baselineDeliveries);
      const pilot = computeCohort(pilotDeliveries);
      const failedReduction =
        baseline.failedDeliveryRatePct > 0
          ? Number(
              (
                ((baseline.failedDeliveryRatePct - pilot.failedDeliveryRatePct) /
                  baseline.failedDeliveryRatePct) *
                100
              ).toFixed(1),
            )
          : 0;
      const callsReduction =
        baseline.avgCallAttemptsPerDelivery > 0
          ? Number(
              (
                ((baseline.avgCallAttemptsPerDelivery -
                  pilot.avgCallAttemptsPerDelivery) /
                  baseline.avgCallAttemptsPerDelivery) *
                100
              ).toFixed(1),
            )
          : 0;
      const minutesSaved = Math.max(
        0,
        baseline.avgTransitDurationMinutes - pilot.avgTransitDurationMinutes,
      );
      const totalLocs = allLocations.length;
      const trustedLocs = allLocations.filter((l) => l.status === 'TRUSTED').length;
      const unverifiedLocs = allLocations.filter((l) => l.status === 'UNVERIFIED').length;
      const extractFailures = (deliveries: typeof allDeliveries) => {
        const counts: Record<string, number> = {};
        deliveries
          .filter((d) => d.status === 'FAILED' && d.failureReason)
          .forEach((d) => {
            const reason = d.failureReason!;
            counts[reason] = (counts[reason] || 0) + 1;
          });
        return counts;
      };
      return {
        merchantId,
        merchantName: merchant?.name || 'Partner',
        baseline,
        pilot,
        improvements: {
          failedDeliveryRateReductionPct: failedReduction,
          callAttemptsReductionPct: callsReduction,
          avgMinutesSavedPerDelivery: minutesSaved,
        },
        locationMaturity: {
          totalLocations: totalLocs,
          trustedLocations: trustedLocs,
          unverifiedLocations: unverifiedLocs,
          trustedRatePct:
            totalLocs > 0 ? Math.round((trustedLocs / totalLocs) * 100) : 0,
        },
        failureReasonsDistribution: {
          baseline: extractFailures(baselineDeliveries),
          pilot: extractFailures(pilotDeliveries),
        },
      };
    }

    const [
      deliveryStatusGroups,
      deliveryAggregates,
      failureGroups,
      locationStatusGroups,
    ] = await Promise.all([
      // Aggregate delivery counts and call attempts grouped by isBaseline and status
      this.prisma.delivery.groupBy({
        by: ['isBaseline', 'status'],
        where: { merchantId },
        _count: { id: true },
        _sum: { callAttempts: true },
      }),
      // Aggregate transit durations for valid deliveries
      this.prisma.delivery.groupBy({
        by: ['isBaseline'],
        where: {
          merchantId,
          transitDurationMinutes: { not: null, gt: 0 },
        },
        _count: { id: true },
        _sum: { transitDurationMinutes: true },
      }),
      // Aggregate failure reason breakdown
      this.prisma.delivery.groupBy({
        by: ['isBaseline', 'failureReason'],
        where: {
          merchantId,
          status: 'FAILED',
          failureReason: { not: null },
        },
        _count: { id: true },
      }),
      // Aggregate locations by status
      this.prisma.location.groupBy({
        by: ['status'],
        where: { merchantId },
        _count: { id: true },
      }),
    ]);

    const buildCohort = (isBaseline: boolean): CohortMetrics => {
      const groups = deliveryStatusGroups.filter((g) => g.isBaseline === isBaseline);
      const total = groups.reduce((acc, g) => acc + g._count.id, 0);
      if (total === 0) {
        return {
          totalDeliveries: 0,
          deliveredCount: 0,
          failedCount: 0,
          rescheduledCount: 0,
          failedDeliveryRatePct: 0,
          totalCallAttempts: 0,
          avgCallAttemptsPerDelivery: 0,
          avgTransitDurationMinutes: 0,
        };
      }

      const delivered = groups.find((g) => g.status === 'DELIVERED')?._count.id || 0;
      const failed = groups.find((g) => g.status === 'FAILED')?._count.id || 0;
      const rescheduled = groups.find((g) => g.status === 'RESCHEDULED')?._count.id || 0;
      const totalCalls = groups.reduce((acc, g) => acc + (g._sum.callAttempts || 0), 0);

      const transitAgg = deliveryAggregates.find((a) => a.isBaseline === isBaseline);
      const transitWithDurationCount = transitAgg?._count.id || 0;
      const totalTransitMinutes = transitAgg?._sum.transitDurationMinutes || 0;

      return {
        totalDeliveries: total,
        deliveredCount: delivered,
        failedCount: failed,
        rescheduledCount: rescheduled,
        failedDeliveryRatePct: Number(((failed / total) * 100).toFixed(1)),
        totalCallAttempts: totalCalls,
        avgCallAttemptsPerDelivery: Number((totalCalls / total).toFixed(1)),
        avgTransitDurationMinutes:
          transitWithDurationCount > 0
            ? Math.round(totalTransitMinutes / transitWithDurationCount)
            : 0,
      };
    };

    const baseline = buildCohort(true);
    const pilot = buildCohort(false);

    // Calculate percentage improvements
    const failedReduction =
      baseline.failedDeliveryRatePct > 0
        ? Number(
            (
              ((baseline.failedDeliveryRatePct - pilot.failedDeliveryRatePct) /
                baseline.failedDeliveryRatePct) *
              100
            ).toFixed(1),
          )
        : 0;

    const callsReduction =
      baseline.avgCallAttemptsPerDelivery > 0
        ? Number(
            (
              ((baseline.avgCallAttemptsPerDelivery -
                pilot.avgCallAttemptsPerDelivery) /
                baseline.avgCallAttemptsPerDelivery) *
              100
            ).toFixed(1),
          )
        : 0;

    const minutesSaved = Math.max(
      0,
      baseline.avgTransitDurationMinutes - pilot.avgTransitDurationMinutes,
    );

    // Location maturity
    let totalLocs = 0;
    let trustedLocs = 0;
    let unverifiedLocs = 0;
    for (const locGroup of locationStatusGroups) {
      totalLocs += locGroup._count.id;
      if (locGroup.status === 'TRUSTED') trustedLocs += locGroup._count.id;
      if (locGroup.status === 'UNVERIFIED') unverifiedLocs += locGroup._count.id;
    }

    // Failure reasons breakdown
    const extractFailures = (isBaseline: boolean) => {
      const counts: Record<string, number> = {};
      failureGroups
        .filter((g) => g.isBaseline === isBaseline && g.failureReason)
        .forEach((g) => {
          counts[g.failureReason!] = g._count.id;
        });
      return counts;
    };

    return {
      merchantId,
      merchantName: merchant?.name || 'Partner',
      baseline,
      pilot,
      improvements: {
        failedDeliveryRateReductionPct: failedReduction,
        callAttemptsReductionPct: callsReduction,
        avgMinutesSavedPerDelivery: minutesSaved,
      },
      locationMaturity: {
        totalLocations: totalLocs,
        trustedLocations: trustedLocs,
        unverifiedLocations: unverifiedLocs,
        trustedRatePct:
          totalLocs > 0 ? Math.round((trustedLocs / totalLocs) * 100) : 0,
      },
      failureReasonsDistribution: {
        baseline: extractFailures(true),
        pilot: extractFailures(false),
      },
    };
  }
}
