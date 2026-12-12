import mongoose from 'mongoose';
import { PROPOSAL_STATUS } from '../constants/index.js';

const fileSchema = new mongoose.Schema(
  { path: { type: String, required: true }, sha256: { type: String, required: true } },
  { _id: false },
);

const proposalSchema = new mongoose.Schema(
  {
    quotation: { type: mongoose.Schema.Types.ObjectId, ref: 'Quotation', required: true, index: true },
    deal: { type: mongoose.Schema.Types.ObjectId, ref: 'Deal', required: true, index: true },
    /** SHA-256 of the secret link token. The token itself is never stored. */
    tokenHash: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: Object.values(PROPOSAL_STATUS),
      default: PROPOSAL_STATUS.ACTIVE,
      required: true,
    },
    expiresAt: { type: Date, required: true },
    /** Everything shown to the client, frozen when the proposal was created. */
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    pdf: { type: fileSchema, required: true },
    signedPdf: { type: fileSchema },
    viewedAt: Date,
    revokedAt: Date,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.tokenHash;
        delete ret.snapshot;
        return ret;
      },
    },
  },
);

export const Proposal = mongoose.model('Proposal', proposalSchema);