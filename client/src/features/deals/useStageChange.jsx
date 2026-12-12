import { useState } from 'react';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useToast } from '../../hooks/useToast.js';
import { dealsService } from '../../services/deals.service.js';

/** Moving to Lost asks for an optional reason first; every other stage applies immediately. */
export function useStageChange(onChanged) {
  const toast = useToast();
  const [pending, setPending] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = async (deal, stage, lostReason) => {
    setBusy(true);
    try {
      await dealsService.changeStage(deal.id, { stage, ...(lostReason ? { lostReason } : {}) });
      toast.success(`Moved to ${stage}`);
      setPending(null);
      setReason('');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requestMove = (deal, stage) => (stage === 'Lost' ? setPending(deal) : apply(deal, stage));

  const dialog = pending && (
    <Modal title="Mark deal as lost?" onClose={() => setPending(null)}>
      <p className="text-sm text-muted">
        <span className="font-medium text-text">{pending.title}</span> will move to Lost. You can reopen it later.
      </p>
      <label htmlFor="lost-reason" className="mb-1.5 mt-4 block text-sm font-medium">
        Reason (optional)
      </label>
      <textarea
        id="lost-reason"
        rows={3}
        maxLength={300}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="block w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-text sm:text-sm"
      />
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={() => setPending(null)}>Cancel</Button>
        <Button variant="danger" loading={busy} onClick={() => apply(pending, 'Lost', reason.trim())}>
          Mark as lost
        </Button>
      </div>
    </Modal>
  );

  return { requestMove, dialog, busy };
}
