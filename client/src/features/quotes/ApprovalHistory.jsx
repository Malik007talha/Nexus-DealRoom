import { formatDateTime, formatMoney } from '../../utils/format.js';

export function ApprovalHistory({ approvals }) {
  if (approvals.length === 0) return <p className="text-sm text-muted">No decisions yet.</p>;
  return (
    <ol className="space-y-4">
      {approvals.map((a) => {
        const approved = a.decision === 'approved';
        return (
          <li key={a.id} className="flex gap-3">
            <span
              aria-hidden="true"
              className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${approved ? 'bg-success' : 'bg-danger'}`}
            />
            <div className="min-w-0 text-sm">
              <p className="break-words font-medium">
                {approved ? 'Approved' : 'Rejected'} by {a.reviewer?.name}
              </p>
              <p className="text-xs text-muted">
                Version {a.quotationVersion} · <span className="num">{formatMoney(a.totalAtDecision)}</span> · {formatDateTime(a.createdAt)}
              </p>
              {a.comment && <p className="mt-1 break-words">{a.comment}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
