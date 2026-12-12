import mongoose from 'mongoose';
import { APPROVAL_STATUS, ROLES } from '../constants/index.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.SALES_REP, required: true },
    isActive: { type: Boolean, default: true },

    // Staff accounts need an admin's approval before they can sign in.
    // Accounts created before approvals existed count as approved.
    approvalStatus: {
      type: String,
      enum: Object.values(APPROVAL_STATUS),
      default: APPROVAL_STATUS.APPROVED,
      required: true,
    },
    lastLoginAt: { type: Date },

    // Password reset fields
    passwordResetTokenHash: { type: String, select: false, default: undefined },
    passwordResetExpiresAt: { type: Date, select: false, default: undefined },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        return ret;
      },
    },
  },
);

export const User = mongoose.model('User', userSchema);
