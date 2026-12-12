import { QUOTE_STATUS as S } from '../constants/index.js';
import { Approval } from '../models/Approval.js';
import { Quotation } from '../models/Quotation.js';
import { ApiError } from '../utils/ApiError.js';

/** `decision` is S.APPROVED or S.REJECTED. Route-level middleware has already required a manager. */
export async function decide(reviewer, id, decision, comment = '') {
  const quotation = await Quotation.findById(id);
  if (!quotation) throw ApiError.notFound('Quotation not found');
  if (quotation.createdBy.equals(reviewer._id)) {
    throw ApiError.forbidden('You cannot review a quotation you created');
  }

  // The status filter makes the transition atomic: two managers cannot both decide.
  const updated = await Quotation.findOneAndUpdate(
    { _id: id, status: S.PENDING },
    { $set: { status: decision } },
    { new: true },
  );
  if (!updated) throw ApiError.conflict('This quotation is not waiting for approval');

  try {
    await Approval.create({
      quotation: updated._id,
      quotationVersion: updated.version,
      reviewer: reviewer._id,
      decision,
      comment,
      totalAtDecision: updated.totals.total,
    });
  } catch (err) {
    await Quotation.updateOne({ _id: id }, { $set: { status: S.PENDING } }); // never leave a decision unrecorded
    throw err;
  }

  if (decision === S.APPROVED) {
    await Quotation.updateMany(
      { number: updated.number, _id: { $ne: updated._id }, status: S.APPROVED },
      { $set: { status: S.SUPERSEDED } },
    );
  }
  return updated;
}
