import { ArrowLeft, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/States.jsx';
import { ROLES } from '../constants/index.js';
import { ProposalPanel } from '../features/proposals/ProposalPanel.jsx';
import { ApprovalHistory } from '../features/quotes/ApprovalHistory.jsx';
import { DecisionDialog } from '../features/quotes/DecisionDialog.jsx';
import { LineItemsView } from '../features/quotes/LineItemsView.jsx';
import { QuoteStatusBadge } from '../features/quotes/QuoteStatusBadge.jsx';
import { QuoteTotals } from '../features/quotes/QuoteTotals.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../hooks/useToast.js';
import { quotesService } from '../services/quotes.service.js';
import { formatDateTime } from '../utils/format.js';

const card = 'rounded-xl border border-border bg-surface p-4 sm:p-6';

export function QuoteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { data, error, reload } = useFetch(() => quotesService.get(id), [id]);
  const [dialog, setDialog] = useState(null); // 'approve' | 'reject' | 'delete'
  const [busy, setBusy] = useState(false);

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading quotation">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const { quotation: q, approvals } = data;
  const isManager = user.role === ROLES.SALES_MANAGER;
  const isOwnQuote = q.createdBy?.id === user.id;
  const dealOpen = !['Won', 'Lost'].includes(q.deal.stage);
  const editable = ['draft', 'rejected'].includes(q.status) && dealOpen;
  const lastRejection = q.status === 'rejected' ? approvals.filter((a) => a.decision === 'rejected').at(-1) : null;

  const run = async (action, message) => {
    setBusy(true);
    try {
      const result = await action();
      toast.success(message);
      setDialog(null);
      return result;
    } catch (err) {
      toast.error(err.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => { if (await run(() => quotesService.submit(id), 'Submitted for approval')) reload(); };
  const decide = async (mode, comment) => {
    const fn = mode === 'approve' ? quotesService.approve : quotesService.reject;
    if (await run(() => fn(id, comment), mode === 'approve' ? 'Quotation approved' : 'Quotation rejected')) reload();
  };
  const revise = async () => {
    const next = await run(() => quotesService.revise(id), 'New version created');
    if (next) navigate(`/quotes/${next.id}/edit`);
  };
  const remove = async () => {
    if (await run(() => quotesService.remove(id), 'Draft deleted')) navigate(`/deals/${q.deal.id}`);
  };

  const actions = (
    <>
      {editable && (
        <Link to={`/quotes/${q.id}/edit`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2">
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit
        </Link>
      )}
      {editable && q.lineItems.length > 0 && <Button loading={busy} onClick={submit}>Submit for approval</Button>}
      {q.status === 'draft' && dealOpen && <Button variant="secondary" onClick={() => setDialog('delete')}>Delete draft</Button>}
      {q.status === 'approved' && dealOpen && <Button variant="secondary" loading={busy} onClick={revise}>Create new version</Button>}
      {q.status === 'pending_approval' && isManager && !isOwnQuote && (
        <>
          <Button variant="secondary" onClick={() => setDialog('reject')}>Reject</Button>
          <Button onClick={() => setDialog('approve')}>Approve</Button>
        </>
      )}
    </>
  );

  return (
    <>
      <Link to={`/deals/${q.deal.id}`} className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-text">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to {q.deal.title}
      </Link>
      <PageHeader
        title={`${q.number} · version ${q.version}`}
        description={`${q.deal.client.company || q.deal.client.name} · created by ${q.createdBy?.name}`}
        actions={actions}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <QuoteStatusBadge status={q.status} />
        {q.status === 'pending_approval' && isOwnQuote && isManager && (
          <p className="text-sm text-muted">You created this quotation, so another manager needs to review it.</p>
        )}
        {q.status === 'pending_approval' && !isManager && (
          <p className="text-sm text-muted">Waiting for a sales manager to review it.</p>
        )}
        {q.status === 'approved' && <p className="text-sm text-muted">Approved quotations are locked. Create a new version to change one.</p>}
        {q.status === 'sent' && <p className="text-sm text-muted">Sent to the client. Revoke the link below to take it back.</p>}
        {q.status === 'signed' && <p className="text-sm text-muted">Signed by the client. This deal is won.</p>}
        {q.status === 'superseded' && <p className="text-sm text-muted">A newer approved version replaced this one.</p>}
      </div>

      {lastRejection && (
        <div role="note" className="mb-4 rounded-xl border border-border bg-danger-soft p-4 text-sm">
          <p className="font-medium text-danger">Rejected by {lastRejection.reviewer?.name}</p>
          <p className="mt-1 break-words">{lastRejection.comment}</p>
          <p className="mt-2 text-muted">Edit the quotation, then submit it again.</p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-4">
          <section aria-label="Products" className={card}>
            <h2 className="mb-4 text-base font-semibold">Products</h2>
            <LineItemsView lines={q.lineItems} />
          </section>
          {q.terms && (
            <section aria-label="Terms" className={card}>
              <h2 className="mb-2 text-base font-semibold">Terms and conditions</h2>
              <p className="whitespace-pre-wrap break-words text-sm">{q.terms}</p>
            </section>
          )}
        </div>

        <div className="space-y-4">
          <section aria-label="Totals" className={card}>
            <QuoteTotals totals={q.totals} />
            <p className="mt-4 text-xs text-muted">Valid for {q.validityDays} days{q.submittedAt ? ` · submitted ${formatDateTime(q.submittedAt)}` : ''}</p>
          </section>
          <ProposalPanel quotation={q} dealOpen={dealOpen} onChanged={reload} />
          <section aria-label="Approval history" className={card}>
            <h2 className="mb-4 text-base font-semibold">Approval history</h2>
            <ApprovalHistory approvals={approvals} />
          </section>
        </div>
      </div>

      {(dialog === 'approve' || dialog === 'reject') && (
        <DecisionDialog mode={dialog} busy={busy} onClose={() => setDialog(null)} onConfirm={(c) => decide(dialog, c)} />
      )}
      {dialog === 'delete' && (
        <Modal title="Delete this draft?" onClose={() => setDialog(null)}>
          <p className="text-sm text-muted">{q.number} will be removed permanently.</p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setDialog(null)}>Keep draft</Button>
            <Button variant="danger" loading={busy} onClick={remove}>Delete draft</Button>
          </div>
        </Modal>
      )}
    </>
  );
}