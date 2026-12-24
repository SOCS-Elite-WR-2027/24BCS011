import mongoose from 'mongoose';

const damageFindingSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low',
    },
    confidence: { type: Number, min: 0, max: 1, default: 0 },
    bbox: { type: [Number], default: undefined },
  },
  { _id: false },
);

const treadInspectionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
    },
    tyreId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tyre',
      required: true,
    },
    inspectionType: {
      type: String,
      enum: ['tread', 'sidewall', 'damage'],
      default: 'tread',
    },
    status: {
      type: String,
      enum: ['processing', 'completed', 'failed', 'rejected_quality'],
      default: 'completed',
    },
    image: {
      publicId: { type: String },
      secureUrl: { type: String },
      overlayUrl: { type: String },
      width: { type: Number },
      height: { type: Number },
    },
    estimatedTreadMm: { type: Number, min: 0, max: 20 },
    remainingLifePercent: { type: Number, min: 0, max: 100 },
    estimatedRemainingKm: { type: Number, min: 0 },
    wearPattern: {
      type: String,
      enum: ['even', 'center_wear', 'edge_wear', 'one_sided_wear', 'feathering', 'unknown'],
      default: 'unknown',
    },
    damages: { type: [damageFindingSchema], default: [] },
    overallConfidence: { type: Number, min: 0, max: 1, default: 0 },
    modelVersion: { type: String, default: 'baseline-v1' },
    manualOverride: {
      depthMm: { type: Number, min: 0, max: 20 },
      note: { type: String, trim: true, maxlength: 300 },
      overriddenAt: { type: Date },
    },
    odometerKm: { type: Number, min: 0 },
    recordedAt: { type: Date, default: Date.now },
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

treadInspectionSchema.index({ tyreId: 1, recordedAt: -1 });
treadInspectionSchema.index({ vehicleId: 1, recordedAt: -1 });

export const TreadInspection = mongoose.model(
  'TreadInspection',
  treadInspectionSchema,
);
