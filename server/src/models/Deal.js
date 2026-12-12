import mongoose from 'mongoose';
import { DEAL_STAGES } from '../constants/index.js';

const clientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    company: { type: String, trim: true, maxlength: 120, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  },
  { _id: false },
);

const dealSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    client: { type: clientSchema, required: true },
    /** Integer minor units (paise/cents) so money never suffers floating-point drift. */
    value: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'value must be an integer' },
    },
    stage: { type: String, enum: DEAL_STAGES, default: 'Lead', required: true },
    lostReason: { type: String, trim: true, maxlength: 300, default: '' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

dealSchema.index({ owner: 1, stage: 1 });
dealSchema.index({ stage: 1, updatedAt: -1 });

export const Deal = mongoose.model('Deal', dealSchema);
