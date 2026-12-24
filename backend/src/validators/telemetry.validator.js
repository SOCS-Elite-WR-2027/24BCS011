import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ID.');

export const createPressureLogSchema = z.object({
  pressurePsi: z.number().min(1).max(150),
  odometerKm: z.number().min(0),
  temperatureState: z.enum(['cold', 'warm']).default('cold'),
  note: z.string().trim().max(300).optional(),
  recordedAt: z.string().datetime().optional(),
});

export const bulkPressureLogSchema = z.object({
  odometerKm: z.number().min(0),
  temperatureState: z.enum(['cold', 'warm']).default('cold'),
  entries: z
    .array(
      z.object({
        tyreId: objectId,
        pressurePsi: z.number().min(1).max(150),
        note: z.string().trim().max(300).optional(),
      }),
    )
    .min(1)
    .max(10),
});

export const uploadSignatureSchema = z.object({
  tyreId: objectId,
});

export const analyzeInspectionSchema = z.object({
  tyreId: objectId,
  publicId: z.string().trim().min(1),
  secureUrl: z.string().url(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  inspectionType: z.enum(['tread', 'sidewall', 'damage']).default('tread'),
  estimatedTreadMm: z.number().min(0).max(20).optional(),
  odometerKm: z.number().min(0).optional(),
});

export const overrideInspectionSchema = z.object({
  depthMm: z.number().min(0).max(20),
  note: z.string().trim().max(300).optional(),
});

export const createMaintenanceSchema = z.object({
  type: z.enum(['rotation', 'alignment', 'balance', 'repair', 'replacement']),
  tyreIds: z.array(objectId).default([]),
  positionMap: z
    .record(
      z.enum(['FL', 'FR', 'RL', 'RR', 'SPARE']),
      z.enum(['FL', 'FR', 'RL', 'RR', 'SPARE']),
    )
    .optional(),
  odometerKm: z.number().min(0),
  performedAt: z.string().datetime().optional(),
  cost: z.number().min(0).default(0),
  currency: z.string().trim().max(5).default('INR'),
  serviceCenter: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateMaintenanceSchema = createMaintenanceSchema.partial();

export const createTripCheckSchema = z.object({
  plannedDistanceKm: z.number().min(1).max(20000),
  loadMode: z.enum(['normal', 'heavy']).default('normal'),
});

export const snoozeReminderSchema = z.object({
  days: z.number().int().min(1).max(90).default(7),
});
