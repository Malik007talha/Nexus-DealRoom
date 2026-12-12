import { useState } from 'react';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';

/** Rejecting needs a reason; approving takes an optional note. */
export function DecisionDialog({ mode, onClose, onConfirm, busy }) {
  const reject = mode === 'reject';
  const [comment, setComment] = useState('');
  const tooShort = reject && comment.trim().length < 3;

  return (
    <Modal title={reject ? 'Reject quotation' : 'Approve quotation'} onClose={onClose}>
      <label htmlFor="decision-comment" className="mb-1.5 block text-sm font-medium">
        {reject ? 'Reason for rejecting' : 'Note (optional)'}
      </label>
      <textarea
        id="decision-comment"
        rows={4}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        className="block w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-text sm:text-sm"
      />
      {reject && <p className="mt-1.5 text-xs text-muted">The sales rep will see this comment.</p>}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          variant={reject ? 'danger' : 'primary'}
          loading={busy}
          disabled={tooShort}
          onClick={() => onConfirm(comment.trim())}
        >
          {reject ? 'Reject' : 'Approve'}
        </Button>
      </div>
    </Modal>
  );
}
