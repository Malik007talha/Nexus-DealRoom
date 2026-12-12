import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    /** Minor units. */
    unitPrice: { type: Number, required: true, min: 0, validate: Number.isInteger },
    /** Tax rate in basis points (1600 = 16%). */
    taxBps: { type: Number, required: true, min: 0, max: 10000, default: 0, validate: Number.isInteger },
    active: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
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

productSchema.index({ active: 1, name: 1 });

export const Product = mongoose.model('Product', productSchema);
