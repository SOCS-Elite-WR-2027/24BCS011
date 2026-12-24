import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\+?[0-9\-\s()]{7,20}$/, 'Please provide a valid mobile number.')
    .optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128)
    .regex(
      /^(?=.*[A-Za-z])(?=.*\d).+$/,
      'Password must include at least one letter and one number.',
    ),
  acceptedTerms: z.boolean().optional(),
  deviceId: z.string().trim().max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1, 'Password is required.').max(128),
  deviceId: z.string().trim().max(120).optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10),
  deviceId: z.string().trim().max(120).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Reset token is invalid or missing.').max(256),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128)
    .regex(
      /^(?=.*[A-Za-z])(?=.*\d).+$/,
      'Password must include at least one letter and one number.',
    ),
});

export const verifyEmailSchema = z.object({
  token: z
    .string()
    .trim()
    .min(16, 'Verification token is invalid or missing.')
    .max(256),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
});

export const logoutSchema = z
  .object({
    refreshToken: z.string().min(10).optional(),
  })
  .optional();

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferences: z
    .object({
      pressureUnit: z.enum(['PSI', 'bar']).optional(),
      distanceUnit: z.enum(['km', 'mi']).optional(),
      pushEnabled: z.boolean().optional(),
      quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      pressureCheckIntervalDays: z.number().int().min(1).max(90).optional(),
    })
    .optional(),
});

export const registerDeviceSchema = z.object({
  deviceId: z.string().trim().min(1).max(120),
  token: z.string().trim().min(10).max(512),
  platform: z.enum(['android', 'ios', 'web']).default('android'),
});
