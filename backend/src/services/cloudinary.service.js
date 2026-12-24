import { cloudinary } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';

function assertConfigured() {
  if (!env.cloudinaryConfigured) {
    throw ApiError.serviceUnavailable(
      'Cloudinary storage is not configured on this server.',
      'CLOUDINARY_NOT_CONFIGURED',
    );
  }
}

export function buildUserTyreFolder(userId, tyreId) {
  return `${env.CLOUDINARY_FOLDER_PREFIX}/${userId}/${tyreId}`;
}

export function buildUserVehicleFolder(userId, vehicleId) {
  return `${env.CLOUDINARY_FOLDER_PREFIX}/${userId}/vehicles/${vehicleId}`;
}

/**
 * Generates short-lived signed parameters for direct mobile -> Cloudinary upload.
 */
export function createUploadSignature({ userId, tyreId }) {
  assertConfigured();
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = buildUserTyreFolder(userId, tyreId);
  const paramsToSign = {
    folder,
    timestamp,
    allowed_formats: 'jpg,jpeg,png,webp',
  };
  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    env.CLOUDINARY_API_SECRET,
  );

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    folder,
    timestamp,
    signature,
    allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
    maxBytes: 5 * 1024 * 1024,
  };
}

/**
 * Streams a validated in-memory image buffer directly to Cloudinary.
 */
export function uploadImageBuffer(
  buffer,
  { userId, tyreId, folderOverride, tags = [] },
) {
  assertConfigured();
  const folder = folderOverride ?? buildUserTyreFolder(userId, tyreId);

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        format: 'webp',
        transformation: [{ width: 1280, height: 1280, crop: 'limit', quality: 'auto' }],
        tags: ['tyretrack', ...tags],
      },
      (error, result) => {
        if (error) {
          return reject(
            ApiError.serviceUnavailable(
              'Failed to upload image to cloud storage.',
              'UPLOAD_FAILED',
            ),
          );
        }
        return resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          width: result.width,
          height: result.height,
        });
      },
    );
    stream.end(buffer);
  });
}

export async function deleteImageAsset(publicId) {
  if (!publicId || !env.cloudinaryConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch {
    // Best-effort cleanup; avoid blocking record deletion
  }
}
