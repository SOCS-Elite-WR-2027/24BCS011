import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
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
    },
    tyreId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tyre',
      default: null,
    },
    source: {
      type: String,
      enum: ['pressure', 'tread', 'damage', 'age', 'maintenance'],
      required: true,
    },
    code: { type: String, required: true },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      required: true,
    },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 400 },
    dedupKey: { type: String, required: true },
    status: {
      type: String,
      enum: ['active', 'read', 'dismissed', 'resolved'],
      default: 'active',
    },
    pushSentAt: { type: Date },
    resolvedAt: { type: Date },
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

alertSchema.index({ userId: 1, status: 1, createdAt: -1 });
alertSchema.index({ dedupKey: 1, status: 1 });

export const Alert = mongoose.model('Alert', alertSchema);
