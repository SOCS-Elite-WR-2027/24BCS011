import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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
    type: {
      type: String,
      enum: ['pressure_check', 'rotation', 'alignment', 'replacement', 'age_check'],
      required: true,
    },
    title: { type: String, required: true, maxlength: 120 },
    dueDate: { type: Date },
    dueOdometerKm: { type: Number },
    status: {
      type: String,
      enum: ['upcoming', 'due', 'overdue', 'snoozed', 'completed'],
      default: 'upcoming',
    },
    snoozedUntil: { type: Date },
    lastNotifiedAt: { type: Date },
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

reminderSchema.index({ status: 1, dueDate: 1 });
reminderSchema.index({ vehicleId: 1, type: 1 });

export const Reminder = mongoose.model('Reminder', reminderSchema);
