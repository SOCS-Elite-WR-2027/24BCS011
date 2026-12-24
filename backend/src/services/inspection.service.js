import { env } from '../config/env.js';
import { TreadInspection } from '../models/treadInspection.model.js';
import { Tyre } from '../models/tyre.model.js';
import { ApiError } from '../utils/apiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { resolveAlertsByDedupKey, upsertAlert } from './alert.service.js';
import {
  buildUserTyreFolder,
  createUploadSignature,
  deleteImageAsset,
  uploadImageBuffer,
} from './cloudinary.service.js';

function computeRemainingMetrics(tyre, treadMm) {
  const usable = Math.max(0.1, (tyre.initialTreadMm ?? 8.0) - 1.6);
  const remainingMm = Math.max(0, treadMm - 1.6);
  const remainingLifePercent = Math.min(
    100,
    Math.round((remainingMm / usable) * 100),
  );
  const wearRate = tyre.wearRateMmPer1000Km || 0.12;
  const estimatedRemainingKm = Math.round((remainingMm / wearRate) * 1000);
  return { remainingLifePercent, estimatedRemainingKm };
}

async function applyTreadAlert(userId, tyre, treadMm) {
  const dedupKey = `tyre:${tyre._id}:TREAD`;
  if (treadMm <= 1.6) {
    await upsertAlert({
      userId,
      vehicleId: tyre.vehicleId,
      tyreId: tyre._id,
      source: 'tread',
      code: 'CRITICAL_TREAD',
      severity: 'critical',
      title: `${tyre.position || 'Tyre'} tread at legal minimum`,
      message: `Tread depth is ${treadMm.toFixed(1)} mm (≤ 1.6 mm). Replace immediately.`,
      dedupKey,
    });
  } else if (treadMm <= 3.0) {
    await upsertAlert({
      userId,
      vehicleId: tyre.vehicleId,
      tyreId: tyre._id,
      source: 'tread',
      code: 'LOW_TREAD',
      severity: 'warning',
      title: `${tyre.position || 'Tyre'} tread running low`,
      message: `Tread depth is ${treadMm.toFixed(1)} mm. Plan replacement soon.`,
      dedupKey,
    });
  } else {
    await resolveAlertsByDedupKey(dedupKey);
  }
}

export async function getSignedUploadParams(userId, tyreId) {
  const tyre = await Tyre.findOne({ _id: tyreId, userId }).lean();
  if (!tyre) throw ApiError.notFound('Tyre not found.');
  return createUploadSignature({ userId, tyreId });
}

export async function uploadAndAnalyzeMultipart(userId, tyreId, file, meta = {}) {
  const tyre = await Tyre.findOne({ _id: tyreId, userId });
  if (!tyre) throw ApiError.notFound('Tyre not found.');
  if (!file) throw ApiError.badRequest('Image file is required.', 'IMAGE_REQUIRED');

  const uploaded = await uploadImageBuffer(file.buffer, {
    userId,
    tyreId,
    tags: [meta.inspectionType || 'tread'],
  });

  return analyzeInspection(userId, {
    tyreId,
    publicId: uploaded.publicId,
    secureUrl: uploaded.secureUrl,
    width: uploaded.width,
    height: uploaded.height,
    inspectionType: meta.inspectionType || 'tread',
    estimatedTreadMm: meta.estimatedTreadMm,
    odometerKm: meta.odometerKm,
  });
}

export async function analyzeInspection(userId, payload) {
  const tyre = await Tyre.findOne({ _id: payload.tyreId, userId });
  if (!tyre) throw ApiError.notFound('Tyre not found.');

  // Ensure client-supplied Cloudinary asset belongs to this user's folder
  const expectedPrefix = buildUserTyreFolder(userId, payload.tyreId);
  if (!payload.publicId.startsWith(expectedPrefix)) {
    throw ApiError.forbidden(
      'Image asset does not belong to this tyre/account.',
      'INVALID_ASSET_OWNER',
    );
  }

  let estimatedTreadMm = payload.estimatedTreadMm ?? tyre.currentTreadMm;
  let wearPattern = 'unknown';
  let damages = [];
  let overallConfidence = payload.estimatedTreadMm !== undefined ? 1.0 : 0.0;
  let modelVersion = 'manual-input';

  if (env.aiServiceConfigured) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        env.AI_SERVICE_TIMEOUT_MS,
      );
      const response = await fetch(`${env.AI_SERVICE_URL}/v1/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Key': env.AI_SERVICE_API_KEY,
        },
        body: JSON.stringify({
          imageUrl: payload.secureUrl,
          inspectionType: payload.inspectionType,
          tyreSpec: tyre.sizeSpec,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        const ai = await response.json();
        estimatedTreadMm = ai.treadDepthMm ?? estimatedTreadMm;
        wearPattern = ai.wearPattern ?? 'unknown';
        damages = Array.isArray(ai.damages) ? ai.damages : [];
        overallConfidence = ai.confidence ?? 0.5;
        modelVersion = ai.modelVersion ?? 'tf-v1';
      }
    } catch {
      // Preserve record with baseline metadata if AI service is temporarily unreachable
      modelVersion = 'ai-unavailable-fallback';
    }
  }

  const { remainingLifePercent, estimatedRemainingKm } = computeRemainingMetrics(
    tyre,
    estimatedTreadMm,
  );

  const inspection = await TreadInspection.create({
    userId,
    vehicleId: tyre.vehicleId,
    tyreId: tyre._id,
    inspectionType: payload.inspectionType,
    status: 'completed',
    image: {
      publicId: payload.publicId,
      secureUrl: payload.secureUrl,
      width: payload.width,
      height: payload.height,
    },
    estimatedTreadMm,
    remainingLifePercent,
    estimatedRemainingKm,
    wearPattern,
    damages,
    overallConfidence,
    modelVersion,
    odometerKm: payload.odometerKm,
  });

  tyre.currentTreadMm = estimatedTreadMm;
  tyre.estimatedRemainingKm = estimatedRemainingKm;
  await tyre.save();

  await applyTreadAlert(userId, tyre, estimatedTreadMm);

  const severeDamage = damages.find(
    (d) => d.severity === 'high' || d.severity === 'critical',
  );
  if (severeDamage) {
    await upsertAlert({
      userId,
      vehicleId: tyre.vehicleId,
      tyreId: tyre._id,
      source: 'damage',
      code: 'TYRE_DAMAGE_DETECTED',
      severity: 'critical',
      title: `${tyre.position || 'Tyre'} damage detected`,
      message: `Detected possible ${severeDamage.type}. Please inspect visually or visit a workshop.`,
      dedupKey: `tyre:${tyre._id}:DAMAGE:${severeDamage.type}`,
    });
  }

  return inspection;
}

export async function overrideInspectionDepth(userId, inspectionId, payload) {
  const inspection = await TreadInspection.findOne({
    _id: inspectionId,
    userId,
  });
  if (!inspection) throw ApiError.notFound('Inspection not found.');

  const tyre = await Tyre.findOne({ _id: inspection.tyreId, userId });
  if (!tyre) throw ApiError.notFound('Tyre not found.');

  const { remainingLifePercent, estimatedRemainingKm } = computeRemainingMetrics(
    tyre,
    payload.depthMm,
  );

  inspection.manualOverride = {
    depthMm: payload.depthMm,
    note: payload.note,
    overriddenAt: new Date(),
  };
  inspection.remainingLifePercent = remainingLifePercent;
  inspection.estimatedRemainingKm = estimatedRemainingKm;
  await inspection.save();

  tyre.currentTreadMm = payload.depthMm;
  tyre.estimatedRemainingKm = estimatedRemainingKm;
  await tyre.save();

  await applyTreadAlert(userId, tyre, payload.depthMm);
  return inspection;
}

export async function getInspectionById(userId, inspectionId) {
  const inspection = await TreadInspection.findOne({
    _id: inspectionId,
    userId,
  });
  if (!inspection) throw ApiError.notFound('Inspection not found.');
  return inspection;
}

export async function listTyreInspections(userId, tyreId, query = {}) {
  const tyre = await Tyre.findOne({ _id: tyreId, userId }).lean();
  if (!tyre) throw ApiError.notFound('Tyre not found.');

  const { page, limit, skip } = parsePagination(query);
  const filter = { tyreId, userId };
  const [items, total] = await Promise.all([
    TreadInspection.find(filter)
      .sort({ recordedAt: -1 })
      .skip(skip)
      .limit(limit),
    TreadInspection.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function deleteInspection(userId, inspectionId) {
  const inspection = await TreadInspection.findOneAndDelete({
    _id: inspectionId,
    userId,
  });
  if (!inspection) throw ApiError.notFound('Inspection not found.');

  if (inspection.image?.publicId) {
    await deleteImageAsset(inspection.image.publicId);
  }
  return { id: String(inspection._id), deleted: true };
}
