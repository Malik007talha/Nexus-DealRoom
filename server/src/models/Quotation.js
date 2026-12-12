import mongoose from 'mongoose';
import { QUOTE_STATUS } from '../constants/index.js';

const int = { type: Number, required: true, min: 0, validate: Number.isInteger };

/** A snapshot of the product at quote time, so later price changes never alter a sent quote. */
const lineSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    quantity: int,
    unitPrice: int,
    taxBps: int,
    subtotal: int,
    discount: int,
    tax: int,
    total: int,
  },
  { _id: false },
);

const quotationSchema = new mongoose.Schema(
  {
    number: { type: String, required: true },
    version: { type: Number, required: true, default: 1, min: 1 },
    deal: { type: mongoose.Schema.Types.ObjectId, ref: 'Deal', required: true, index: true },
    status: {
      type: String,
      enum: Object.values(QUOTE_STATUS),
      default: QUOTE_STATUS.DRAFT,
      required: true,
      index: true,
    },
    lineItems: { type: [lineSchema], default: [] },
    /** kind "percent": value is basis points. kind "fixed": value is minor units. */
    discount: {
      kind: { type: String, enum: ['percent', 'fixed'], default: 'fixed' },
      value: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    },
    totals: {
      subtotal: { type: Number, default: 0 },
      discount: { type: Number, default: 0 },
      tax: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    validityDays: { type: Number, default: 30, min: 1, max: 365 },
    terms: { type: String, trim: true, maxlength: 2000, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    submittedAt: Date,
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

quotationSchema.index({ number: 1, version: 1 }, { unique: true });

export const Quotation = mongoose.model('Quotation', quotationSchema);
