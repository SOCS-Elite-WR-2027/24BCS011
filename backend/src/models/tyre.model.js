import mongoose from 'mongoose';

const positionHistorySchema = new mongoose.Schema(
  {
    fromPosition: { type: String, default: null },
    toPosition: { type: String, default: null },
    odometerKm: { type: Number, min: 0, default: 0 },
    reason: {
      type: String,
      enum: ['install', 'rotation', 'spare_swap', 'retire'],
      default: 'rotation',
    },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const tyreSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    // Supports standard 4-wheel cars, multi-axle/heavy vehicles, and multiple spares
    position: {
      type: String,
      enum: [
        'FL',
        'FR',
        'ML',
        'MR',
        'RL',
        'RR',
        'RL_OUTER',
        'RR_OUTER',
        'SPARE',
        'SPARE_2',
        null,
      ],
      default: null,
    },
    positionHistory: { type: [positionHistorySchema], default: [] },
    status: {
      type: String,
      enum: ['active', 'retired'],
      default: 'active',
    },
    brand: { type: String, required: true, trim: true, maxlength: 60 },
    model: { type: String, trim: true, maxlength: 60, default: '' },
    sizeSpec: { type: String, trim: true, maxlength: 30, default: '' },
    serialNumber: { type: String, trim: true, uppercase: true, maxlength: 50 },
    category: {
      type: String,
      enum: [
        'all_season',
        'summer',
        'winter',
        'all_terrain',
        'highway',
        'performance',
        'spare_compact',
        'other',
      ],
      default: 'all_season',
    },
    expectedLifespanKm: { type: Number, min: 1000, default: null },
    dotCode: { type: String, trim: true, uppercase: true, maxlength: 20 },
    manufacturedAt: { type: Date },
    installedAt: { type: Date, default: Date.now },
    installedOdometerKm: { type: Number, default: 0, min: 0 },
    currentKm: { type: Number, default: 0, min: 0 },
    initialTreadMm: { type: Number, default: 8.0, min: 1.6, max: 20 },
    currentTreadMm: { type: Number, default: 8.0, min: 0, max: 20 },
    wearRateMmPer1000Km: { type: Number, default: 0.12, min: 0 },
    estimatedRemainingKm: { type: Number, default: 50000, min: 0 },
    lastPressurePsi: { type: Number, min: 0, max: 150, default: 0 },
    targetPressurePsi: { type: Number, min: 10, max: 120, default: 33 },
    lastCheckedAt: { type: Date },
    lastRotatedAt: { type: Date },
    lastRotatedKm: { type: Number, default: 0, min: 0 },
    lastAlignedAt: { type: Date },
    lastAlignedKm: { type: Number, default: 0, min: 0 },
    purchaseCost: { type: Number, min: 0, default: 0 },
    retiredAt: { type: Date },
    retiredReason: { type: String, trim: true, maxlength: 200 },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
        return ret;
      },
    },
  },
);

tyreSchema.index({ vehicleId: 1, status: 1, position: 1 });
tyreSchema.index({ userId: 1, status: 1, currentTreadMm: 1 });
tyreSchema.index(
  { userId: 1, serialNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      serialNumber: { $type: 'string', $gt: '' },
    },
  },
);
tyreSchema.index(
  { vehicleId: 1, position: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: 'active',
      position: { $type: 'string' },
    },
  },
);

export const Tyre = mongoose.model('Tyre', tyreSchema);
