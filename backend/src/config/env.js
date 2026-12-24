import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  ENABLE_SCHEDULER: z
    .string()
    .default('true')
    .transform((v) => v.toLowerCase() === 'true'),

  CORS_ORIGINS: z
    .string()
    .default('http://localhost:8080,http://localhost:3000'),

  MONGODB_URI: z
    .string()
    .min(1, 'MONGODB_URI is required')
    .default('mongodb://127.0.0.1:27017/tyretrack'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16, 'JWT_ACCESS_SECRET must be at least 16 characters')
    .default('dev-insecure-jwt-secret-change-in-production'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(200),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  CLOUDINARY_FOLDER_PREFIX: z.string().default('tyretrack'),

  FIREBASE_PROJECT_ID: z.string().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
  FIREBASE_PRIVATE_KEY: z.string().optional().default(''),

  AI_SERVICE_URL: z.string().optional().default(''),
  AI_SERVICE_API_KEY: z.string().optional().default(''),
  AI_SERVICE_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment configuration:',
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

const raw = parsed.data;

if (
  raw.NODE_ENV === 'production' &&
  raw.JWT_ACCESS_SECRET.includes('dev-insecure')
) {
  console.error(
    'Refusing to start in production with the default JWT_ACCESS_SECRET.',
  );
  process.exit(1);
}

export const env = Object.freeze({
  ...raw,
  isProduction: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  corsOrigins: raw.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  cloudinaryConfigured: Boolean(
    raw.CLOUDINARY_CLOUD_NAME &&
      raw.CLOUDINARY_API_KEY &&
      raw.CLOUDINARY_API_SECRET,
  ),
  firebaseConfigured: Boolean(
    raw.FIREBASE_PROJECT_ID &&
      raw.FIREBASE_CLIENT_EMAIL &&
      raw.FIREBASE_PRIVATE_KEY,
  ),
  aiServiceConfigured: Boolean(raw.AI_SERVICE_URL),
});
