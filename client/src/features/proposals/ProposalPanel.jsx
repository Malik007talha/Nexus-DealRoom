import { Copy, FileText, Send } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/States.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { useToast } from '../../hooks/useToast.js';
import { proposalsService } from '../../services/proposals.service.js';
import { formatDate, formatDateTime } from '../../utils/format.js';
import { SignatureAudit } from './SignatureAudit.jsx';

const TAGS = {
  active: ['Link active', 'bg-primary-soft text-primary border-transparent'],
  signed: ['Signed', 'bg-success-soft text-success border-transparent'],
  revoked: ['Revoked', 'bg-surface-2 text-muted border-border'],
  expired: ['Expired', 'bg-danger-soft text-danger border-transparent'],
};

const linkButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium hover:bg-surface-2';

function effectiveStatus(p) {
  return p.status === 'active' && new Date(p.expiresAt) <= new Date() ? 'expired' : p.status;
}

/** Shown once, right after the link is created. The server keeps only a hash, so it cannot be shown again. */
function LinkDialog({ link, onClose }) {
  const toast = useToast();
  const input = useRef(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copied');
    } catch {
      input.current?.select();
      toast.error('Could not copy automatically. The link is selected: press Ctrl+C (or Cmd+C).');
    }
  };

  return (
    <Modal title="Link ready to send" onClose={onClose}>
      <p className="text-sm text-muted">
        Send this private link to your client. Copy it now: for security it cannot be shown again. If you lose it,
        revoke it and create a new one.
      </p>
      <input
        ref={input}
        readOnly
        value={link}
        aria-label="Private signing link"
        onFocus={(e) => e.target.select()}
        className="mt-4 block min-h-11 w-full rounded-lg border border-border bg-surface-2 px-3 text-base text-text sm:text-sm"
      />
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Done</Button>
        <Button onClick={copy}>
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy link
        </Button>
      </div>
    </Modal>
  );
}

/** The client-proposal section of the quotation page: send, copy link, open PDFs, revoke, audit trail. */
export function ProposalPanel({ quotation, dealOpen, onChanged }) {
  const toast = useToast();
  const { data, error, reload } = useFetch(
    () => proposalsService.list(quotation.id),
    [quotation.id, quotation.status],
  );
  const [link, setLink] = useState('');
  const [revoking, setRevoking] = useState(null);
  const [busy, setBusy] = useState(false);

  const canSend = quotation.status === 'approved' && dealOpen;
  const hasProposals = (data?.length ?? 0) > 0;
  if (!canSend && !['sent', 'signed'].includes(quotation.status) && !hasProposals) return null;

  const send = async () => {
    setBusy(true);
    try {
      const result = await proposalsService.create(quotation.id);
      setLink(result.link);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    setBusy(true);
    try {
      await proposalsService.revoke(revoking.id);
      toast.success('Link revoked');
      setRevoking(null);
      onChanged();
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Client proposal" className="rounded-xl border border-border bg-surface p-4 sm:p-6">
      <h2 className="mb-4 text-base font-semibold">Client proposal</h2>

      {canSend && (
        <div className="mb-4">
          <p className="mb-3 text-sm text-muted">
            Creates the proposal PDF and a private link your client can open to review and sign.
          </p>
          <Button loading={busy} onClick={send} className="w-full sm:w-auto">
            <Send className="h-4 w-4" aria-hidden="true" />
            Send to client
          </Button>
        </div>
      )}

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton className="h-16" />
      ) : (
        <ul className="space-y-3">
          {data.map((p) => {
            const state = effectiveStatus(p);
            const [label, style] = TAGS[state];
            return (
              <li key={p.id} className="rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}>{label}</span>
                  <span className="text-xs text-muted">Created {formatDate(p.createdAt)}</span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  {p.viewedAt ? `Opened by the client ${formatDateTime(p.viewedAt)}` : 'Not opened yet'}
                  {state === 'active' || state === 'expired' ? ` · expires ${formatDate(p.expiresAt)}` : ''}
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <a href={proposalsService.pdfUrl(p.id)} target="_blank" rel="noreferrer" className={linkButton}>
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    View PDF
                  </a>
                  {state === 'signed' && (
                    <a href={proposalsService.pdfUrl(p.id, true)} target="_blank" rel="noreferrer" className={linkButton}>
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      Signed PDF
                    </a>
                  )}
                  {state === 'active' && (
                    <Button variant="secondary" onClick={() => setRevoking(p)}>Revoke link</Button>
                  )}
                </div>
                {state === 'signed' && <SignatureAudit proposalId={p.id} />}
              </li>
            );
          })}
        </ul>
      )}

      {link && <LinkDialog link={link} onClose={() => setLink('')} />}
      {revoking && (
        <Modal title="Revoke this link?" onClose={() => setRevoking(null)}>
          <p className="text-sm text-muted">
            The client will no longer be able to open or sign this proposal. You can send a new link afterwards.
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setRevoking(null)}>Keep link</Button>
            <Button variant="danger" loading={busy} onClick={revoke}>Revoke link</Button>
          </div>
        </Modal>
      )}
    </section>
  );
}