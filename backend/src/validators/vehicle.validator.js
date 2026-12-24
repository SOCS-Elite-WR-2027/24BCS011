import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ID.');

export const vehicleIdParamSchema = z.object({ vehicleId: objectId });
export const tyreIdParamSchema = z.object({ tyreId: objectId });
export const idParamSchema = z.object({ id: objectId });

export const createVehicleSchema = z.object({
  name: z.string().trim().min(2, 'Vehicle name must be at least 2 characters.').max(80),
  make: z.string().trim().min(1, 'Manufacturer is required.').max(50),
  model: z.string().trim().min(1, 'Model is required.').max(50),
  year: z
    .number()
    .int()
    .min(1950, 'Manufacturing year must be 1950 or later.')
    .max(new Date().getFullYear() + 1, 'Manufacturing year cannot be in the far future.'),
  plate: z
    .string()
    .trim()
    .min(3, 'Registration number must be at least 3 characters.')
    .max(20)
    .transform((v) => v.toUpperCase()),
  vehicleType: z
    .enum(['sedan', 'hatchback', 'suv', 'truck', 'van', 'motorcycle', 'other'])
    .optional()
    .default('sedan'),
  fuelType: z
    .enum(['petrol', 'diesel', 'electric', 'hybrid', 'cng', 'lpg', 'other'])
    .optional()
    .default('petrol'),
  odometerKm: z.number().min(0, 'Odometer reading cannot be negative.').default(0),
  recommendedFrontPsi: z.number().min(10).max(120).default(33),
  recommendedRearPsi: z.number().min(10).max(120).default(32),
  recommendedSparePsi: z.number().min(10).max(120).default(60),
  rotationIntervalKm: z.number().int().min(1000).default(10000),
  rotationIntervalDays: z.number().int().min(30).default(180),
  alignmentIntervalKm: z.number().int().min(1000).default(20000),
  alignmentIntervalDays: z.number().int().min(30).default(365),
});

export const updateVehicleSchema = createVehicleSchema.partial();

export const createTyreSchema = z.object({
  position: z.enum(['FL', 'FR', 'RL', 'RR', 'SPARE', 'SPARE_2']),
  brand: z.string().trim().min(1, 'Tyre brand is required.').max(60),
  model: z.string().trim().max(60).optional().default(''),
  sizeSpec: z.string().trim().min(1, 'Tyre size is required.').max(30),
  serialNumber: z.string().trim().max(50).optional().default(''),
  category: z
    .enum([
      'all_season',
      'summer',
      'winter',
      'all_terrain',
      'highway',
      'performance',
      'spare_compact',
      'other',
    ])
    .optional()
    .default('all_season'),
  expectedLifespanKm: z.number().min(1000).max(300000).nullable().optional(),
  dotCode: z.string().trim().max(20).optional(),
  manufacturedAt: z.string().datetime().optional(),
  installedAt: z.string().datetime().optional(),
  installedOdometerKm: z.number().min(0).default(0),
  initialTreadMm: z.number().min(1.6).max(20).default(8.0),
  currentTreadMm: z.number().min(0).max(20).optional(),
  targetPressurePsi: z.number().min(10).max(120).optional(),
  purchaseCost: z.number().min(0).default(0),
});

export const updateTyreSchema = createTyreSchema.partial();

export const retireTyreSchema = z.object({
  reason: z.string().trim().min(1).max(200).default('Replaced'),
  finalOdometerKm: z.number().min(0).optional(),
});
