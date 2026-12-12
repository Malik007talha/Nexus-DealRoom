import mongoose from 'mongoose';

/** Append-only: a decision is never edited or deleted, so the history stays trustworthy. */
const approvalSchema = new mongoose.Schema(
  {
    quotation: { type: mongoose.Schema.Types.ObjectId, ref: 'Quotation', required: true, index: true },
    quotationVersion: { type: Number, required: true },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    decision: { type: String, enum: ['approved', 'rejected'], required: true },
    comment: { type: String, trim: true, maxlength: 1000, default: '' },
    totalAtDecision: { type: Number, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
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

export const Approval = mongoose.model('Approval', approvalSchema);
