import crypto from 'node:crypto';

import { logger } from '../utils/logger.js';

/**
 * Attaches a request ID and logs structured HTTP completion metadata.
 */
export function requestLogger(req, res, next) {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.length <= 64
      ? incomingId
      : `req_${crypto.randomUUID()}`;

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const level =
      res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';

    logger[level](
      {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(1)),
        userId: req.user?.id,
        ip: req.ip,
      },
      'HTTP request completed',
    );
  });

  next();
}
