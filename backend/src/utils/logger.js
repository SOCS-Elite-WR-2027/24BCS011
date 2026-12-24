import pino from 'pino';

import { env } from '../config/env.js';

export const logger = pino({
  level: env.isTest ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'body.password',
      'body.refreshToken',
      'token',
      'password',
      'passwordHash',
    ],
    censor: '[REDACTED]',
  },
  base: { service: 'tyretrack-api' },
  timestamp: pino.stdTimeFunctions.isoTime,
});
