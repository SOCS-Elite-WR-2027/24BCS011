import mongoose from 'mongoose';
import multer from 'multer';

import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { sendError } from '../utils/apiResponse.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req, _res, next) {
  next(
    ApiError.notFound(
      `Route ${req.method} ${req.originalUrl} does not exist.`,
      'ROUTE_NOT_FOUND',
    ),
  );
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image size exceeds the 5 MB limit.'
        : err.message;
    return sendError(res, {
      statusCode: 400,
      code: 'UPLOAD_ERROR',
      message,
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_ID',
      message: `Invalid identifier format for '${err.path}'.`,
    });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Database validation failed.',
      details,
    });
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern ?? {});
    return sendError(res, {
      statusCode: 409,
      code: 'DUPLICATE_RECORD',
      message: `A record with this ${fields.join(', ') || 'value'} already exists.`,
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Request body contains malformed JSON.',
    });
  }

  logger.error(
    { err, requestId: req.requestId, path: req.originalUrl, method: req.method },
    'Unhandled server error',
  );

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: env.isProduction
      ? 'An unexpected error occurred.'
      : err.message || 'Internal server error',
  });
}
