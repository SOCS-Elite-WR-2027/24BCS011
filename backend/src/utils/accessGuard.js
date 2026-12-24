import { ApiError } from './apiError.js';

/**
 * Ensures every MongoDB query is strictly scoped to the authenticated owner
 * (prevents BOLA / IDOR cross-user access), unless explicitly bypassed by admin.
 */
export function scopedFilter(user, filter = {}) {
  if (!user?.id) {
    throw ApiError.unauthorized('Authenticated user context is required.');
  }
  if (user.role === 'admin') {
    return { ...filter };
  }
  return { ...filter, userId: user.id };
}

/**
 * Verifies an already-fetched document belongs to the requesting user.
 */
export function assertOwnership(doc, user, resourceName = 'Record') {
  if (!doc) {
    throw ApiError.notFound(`${resourceName} not found.`);
  }
  const ownerId = String(doc.userId ?? doc.ownerId ?? '');
  if (user.role !== 'admin' && ownerId !== String(user.id)) {
    throw ApiError.forbidden(
      `You do not have permission to access this ${resourceName.toLowerCase()}.`,
    );
  }
  return doc;
}
