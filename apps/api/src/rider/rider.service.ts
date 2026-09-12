import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { WebhooksService } from '../webhooks/webhooks.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import type { UploadImageDto } from '../uploads/uploads.dto.js';
import type { RiderCompleteTaskDto } from './dto/rider-complete-task.dto.js';
import type { RiderFailTaskDto } from './dto/rider-fail-task.dto.js';
import type { RiderCorrectionDto } from './dto/rider-correction.dto.js';
import type { RiderUpdateStatusDto } from './dto/rider-update-status.dto.js';

@Injectable()
export class RiderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooksService: WebhooksService,
    private readonly uploadsService: UploadsService,
  ) {}

  /**
   * Look up a task by its CUID or human-friendly tracking reference (e.g. LM-GOURMET-9922).
   */
  async getTask(idOrRef: string) {
    const trimmed = idOrRef.trim();
    const delivery = await this.prisma.delivery.findFirst({
      where: {
        OR: [{ id: trimmed }, { trackingReference: trimmed }],
      },
      include: {
        location: true,
        merchant: {
          select: {
            id: true,
            name: true,
            slug: true,
            webhookUrl: true,
          },
        },
        proofs: {
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!delivery) {
      throw new NotFoundException(`Delivery task "${idOrRef}" not found.`);
    }

    return {
      id: delivery.id,
      trackingReference: delivery.trackingReference,
      status: delivery.status,
      recipientName: delivery.recipientName || 'Customer',
      recipientPhone: delivery.recipientPhone || null,
      isBaseline: delivery.isBaseline,
      callAttempts: delivery.callAttempts,
      expectedOtpRequired: Boolean(delivery.expectedOtp),
      notes: delivery.notes,
      dispatchedAt: delivery.dispatchedAt,
      completedAt: delivery.completedAt,
      merchant: {
        id: delivery.merchant.id,
        name: delivery.merchant.name,
        slug: delivery.merchant.slug,
      },
      location: delivery.location
        ? {
            id: delivery.location.id,
            latitude: delivery.location.latitude,
            longitude: delivery.location.longitude,
            landmarkText: delivery.location.landmarkText,
            gateDescription: delivery.location.gateDescription,
            unitPath: delivery.location.unitPath,
            photoUrl: delivery.location.photoUrl,
            confidenceScore: delivery.location.confidenceScore,
            status: delivery.location.status,
          }
        : null,
      proof: delivery.proofs?.[0] || null,
    };
  }

  /**
   * Lists active tasks for the rider queue (PENDING, DISPATCHED, IN_TRANSIT).
   */
  async listActiveTasks(search?: string) {
    const where: any = {
      status: { in: ['PENDING', 'DISPATCHED', 'IN_TRANSIT'] },
    };

    if (search?.trim()) {
      where.OR = [
        { trackingReference: { contains: search.trim(), mode: 'insensitive' } },
        { recipientName: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const tasks = await this.prisma.delivery.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        location: true,
        merchant: {
          select: { id: true, name: true },
        },
      },
    });

    return tasks.map((d) => ({
      id: d.id,
      trackingReference: d.trackingReference,
      status: d.status,
      recipientName: d.recipientName || 'Customer',
      recipientPhone: d.recipientPhone,
      landmarkText: d.location?.landmarkText || 'Lagos Delivery Stop',
      gateDescription: d.location?.gateDescription,
      photoUrl: d.location?.photoUrl,
      merchantName: d.merchant.name,
      createdAt: d.createdAt,
      expectedOtpRequired: Boolean(d.expectedOtp),
    }));
  }

  /**
   * Rider starts transit towards destination.
   */
  async updateStatus(idOrRef: string, dto: RiderUpdateStatusDto) {
    const task = await this.getTask(idOrRef);

    const updated = await this.prisma.delivery.update({
      where: { id: task.id },
      data: {
        status: dto.status,
        ...((dto.status === 'IN_TRANSIT' || dto.status === 'DISPATCHED') && !task.dispatchedAt
          ? { dispatchedAt: new Date() }
          : {}),
      },
      include: { location: true },
    });

    const event = dto.status === 'IN_TRANSIT' ? 'delivery.en_route' : 'delivery.assigned';

    // Dispatch webhook to merchant backend
    this.webhooksService
      .dispatch(task.merchant.id, event, {
        deliveryId: updated.id,
        trackingReference: updated.trackingReference,
        status: updated.status,
        recipientName: updated.recipientName,
        recipientPhone: updated.recipientPhone,
        latitude: updated.location?.latitude || null,
        longitude: updated.location?.longitude || null,
        landmarkText: updated.location?.landmarkText || null,
        dispatchedAt: updated.dispatchedAt,
      })
      .catch(() => {});

    return {
      success: true,
      message: `Delivery updated to ${dto.status}.`,
      delivery: updated,
    };
  }

  /**
   * Complete delivery and certify Proof of Delivery (POD).
   * Validates OTP, computes SHA-256 certificate, and triggers automated webhook.
   */
  async completeTask(idOrRef: string, dto: RiderCompleteTaskDto) {
    const taskRecord = await this.prisma.delivery.findFirst({
      where: {
        OR: [{ id: idOrRef.trim() }, { trackingReference: idOrRef.trim() }],
      },
      include: { location: true, merchant: true },
    });

    if (!taskRecord) {
      throw new NotFoundException(`Delivery task "${idOrRef}" not found.`);
    }

    let otpVerified = false;
    if (dto.otpCode && dto.otpCode.trim().length >= 4) {
      const trimmedCode = dto.otpCode.trim();
      if (taskRecord.expectedOtp) {
        otpVerified = taskRecord.expectedOtp.trim() === trimmedCode;
      } else {
        otpVerified = true;
      }
    }

    const lat = dto.latitude ?? taskRecord.location?.latitude ?? 6.4474;
    const lng = dto.longitude ?? taskRecord.location?.longitude ?? 3.4731;
    const callsMade = dto.callAttempts ?? taskRecord.callAttempts ?? 0;

    // Cryptographic SHA-256 verification hash
    const rawData = `${taskRecord.merchantId}-${taskRecord.trackingReference}-${lat}-${lng}-${Date.now()}`;
    const verificationHash = `SHA256: ${crypto.createHash('sha256').update(rawData).digest('hex').slice(0, 12)}`;

    const expectedOtpRequired = Boolean(taskRecord.expectedOtp);
    const statusCategory = expectedOtpRequired
      ? (otpVerified ? 'TRUSTED' : 'FLAGGED')
      : (callsMade <= 2 ? 'TRUSTED' : 'FLAGGED');

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedDelivery = await tx.delivery.update({
        where: { id: taskRecord.id },
        data: {
          status: 'DELIVERED',
          completedAt: new Date(),
          callAttempts: callsMade,
          failureReason: null,
          notes: dto.notes
            ? `${taskRecord.notes ? taskRecord.notes + ' | ' : ''}${dto.notes}`
            : taskRecord.notes,
        },
        include: { location: true },
      });

      const proof = await tx.proofOfDelivery.create({
        data: {
          merchantId: taskRecord.merchantId,
          deliveryId: taskRecord.id,
          trackingReference: taskRecord.trackingReference,
          recipientName: taskRecord.recipientName || 'Customer',
          landmarkText: taskRecord.location?.landmarkText || 'Destination',
          gateDescription: taskRecord.location?.gateDescription || null,
          latitude: lat,
          longitude: lng,
          geotag: dto.geotag || `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`,
          podPhotoUrl: dto.podPhotoUrl || null,
          otpVerified,
          otpCode: dto.otpCode?.trim() || null,
          callAttempts: callsMade,
          riderName: dto.riderName?.trim() || 'Ibrahim (Courier)',
          riderVehicle: dto.riderVehicle?.trim() || 'Motorcycle TVS Neo XR',
          verificationHash,
          statusCategory,
        },
      });

      return { delivery: updatedDelivery, proof };
    });

    // Automated Webhook Event Bus: notify merchant of certified delivery
    this.webhooksService
      .dispatch(taskRecord.merchantId, 'delivery.delivered', {
        deliveryId: result.delivery.id,
        trackingReference: result.delivery.trackingReference,
        status: 'DELIVERED',
        recipientName: result.delivery.recipientName,
        recipientPhone: result.delivery.recipientPhone,
        landmarkText: result.proof.landmarkText,
        gateDescription: result.proof.gateDescription,
        latitude: result.proof.latitude,
        longitude: result.proof.longitude,
        geotag: result.proof.geotag,
        podPhotoUrl: result.proof.podPhotoUrl,
        otpVerified: result.proof.otpVerified,
        verificationHash: result.proof.verificationHash,
        statusCategory: result.proof.statusCategory,
        riderName: result.proof.riderName,
        riderVehicle: result.proof.riderVehicle,
        callAttempts: result.proof.callAttempts,
        completedAt: result.proof.createdAt,
      })
      .catch(() => {});

    return {
      success: true,
      message: 'Delivery successfully completed and certified with Proof of Delivery.',
      proof: result.proof,
      certificate: {
        verificationHash: result.proof.verificationHash,
        trackingReference: result.proof.trackingReference,
        timestamp: result.proof.createdAt,
        statusCategory: result.proof.statusCategory,
        otpVerified: result.proof.otpVerified,
      },
    };
  }

  /**
   * Report delivery failure.
   */
  async failTask(idOrRef: string, dto: RiderFailTaskDto) {
    const taskRecord = await this.prisma.delivery.findFirst({
      where: {
        OR: [{ id: idOrRef.trim() }, { trackingReference: idOrRef.trim() }],
      },
      include: { location: true },
    });

    if (!taskRecord) {
      throw new NotFoundException(`Delivery task "${idOrRef}" not found.`);
    }

    const callsMade = dto.callAttempts ?? taskRecord.callAttempts ?? 1;

    const updated = await this.prisma.delivery.update({
      where: { id: taskRecord.id },
      data: {
        status: 'FAILED',
        failureReason: dto.failureReason,
        callAttempts: callsMade,
        completedAt: new Date(),
        notes: dto.notes
          ? `${taskRecord.notes ? taskRecord.notes + ' | ' : ''}${dto.notes}`
          : taskRecord.notes,
      },
      include: { location: true },
    });

    // Automated Webhook Event Bus: notify merchant of failed delivery
    this.webhooksService
      .dispatch(taskRecord.merchantId, 'delivery.failed', {
        deliveryId: updated.id,
        trackingReference: updated.trackingReference,
        status: 'FAILED',
        recipientName: updated.recipientName,
        recipientPhone: updated.recipientPhone,
        failureReason: updated.failureReason,
        callAttempts: updated.callAttempts,
        notes: updated.notes,
        completedAt: updated.completedAt,
      })
      .catch(() => {});

    return {
      success: true,
      message: 'Delivery marked as failed.',
      delivery: updated,
    };
  }

  /**
   * Submit rider location or gate description correction into ops audit queue.
   */
  async submitCorrection(idOrRef: string, dto: RiderCorrectionDto) {
    const task = await this.getTask(idOrRef);

    const pinDrift = dto.pinDriftMeters ?? 0;
    let type = 'GATE_CONFLICT';
    let status = 'PENDING_REVIEW';

    if (pinDrift > 200) {
      type = 'PIN_DRIFT_ALERT';
    } else if (
      dto.originalGate &&
      dto.originalGate.toLowerCase().trim() === dto.reportedGate.toLowerCase().trim()
    ) {
      type = 'CONFIRMATION';
      status = 'ACCEPTED';
    }

    const correction = await this.prisma.correction.create({
      data: {
        merchantId: task.merchant.id,
        deliveryRef: task.trackingReference,
        locationId: task.location?.id || null,
        landmarkText: task.location?.landmarkText || 'Lagos Address',
        originalGate: dto.originalGate || task.location?.gateDescription || null,
        reportedGate: dto.reportedGate.trim(),
        pinDriftMeters: pinDrift,
        riderName: dto.riderName?.trim() || 'Ibrahim (Courier)',
        riderConfidence: dto.riderConfidence ?? 85,
        type,
        status,
      },
    });

    return {
      success: true,
      message: 'Correction logged for operations audit review.',
      correction,
    };
  }

  /**
   * Upload image directly for rider POD or gate photo.
   */
  async uploadPhoto(dto: UploadImageDto) {
    return this.uploadsService.saveBase64Image(dto);
  }
}
