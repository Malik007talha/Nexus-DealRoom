import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema(
  { path: { type: String, required: true }, sha256: { type: String, required: true } },
  { _id: false },
);

/** The audit record of one signing. `proposal` is unique, so a proposal can only ever be signed once. */
const signatureSchema = new mongoose.Schema(
  {
    proposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', required: true, unique: true },
    quotation: { type: mongoose.Schema.Types.ObjectId, ref: 'Quotation', required: true },
    deal: { type: mongoose.Schema.Types.ObjectId, ref: 'Deal', required: true },
    signerName: { type: String, required: true, trim: true, maxlength: 120 },
    consent: { type: Boolean, required: true },
    signedAt: { type: Date, required: true },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '', maxlength: 300 },
    image: { type: fileSchema, required: true },
    unsignedPdfSha256: { type: String, required: true },
    signedPdfSha256: { type: String, required: true },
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

export const Signature = mongoose.model('Signature', signatureSchema);