import mongoose from 'mongoose';

const tripCheckSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
    },
    plannedDistanceKm: { type: Number, required: true, min: 1 },
    loadMode: {
      type: String,
      enum: ['normal', 'heavy'],
      default: 'normal',
    },
    verdict: {
      type: String,
      enum: ['safe', 'caution', 'unsafe'],
      required: true,
    },
    warnings: [
      {
        _id: false,
        tyreId: { type: String },
        position: { type: String },
        code: { type: String, required: true },
        severity: { type: String, enum: ['info', 'warning', 'critical'] },
        message: { type: String, required: true },
        recommendation: { type: String },
      },
    ],
    checkedAt: { type: Date, default: Date.now },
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

tripCheckSchema.index({ vehicleId: 1, checkedAt: -1 });

export const TripCheck = mongoose.model('TripCheck', tripCheckSchema);
