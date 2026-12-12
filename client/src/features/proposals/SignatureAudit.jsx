import { ShieldCheck } from 'lucide-react';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/States.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { proposalsService } from '../../services/proposals.service.js';
import { formatDateTime } from '../../utils/format.js';

function Row({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="break-words text-sm">{children || '—'}</dd>
    </div>
  );
}

/** The signing record for a signed proposal. Fingerprints are tucked into a collapsible block. */
export function SignatureAudit({ proposalId }) {
  const { data, error, reload } = useFetch(() => proposalsService.signature(proposalId), [proposalId]);

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Skeleton className="mt-3 h-24" />;

  const prints = [
    ['Proposal sent for signing', data.unsignedPdfSha256],
    ['Signed proposal', data.signedPdfSha256],
    ['Signature image', data.signatureImageSha256],
  ];

  return (
    <div className="mt-3 rounded-lg bg-surface-2 p-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
        Signing record
      </p>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <Row label="Signed by">{data.signerName}</Row>
        <Row label="Signed at">{formatDateTime(data.signedAt)}</Row>
        <Row label="IP address">{data.ip}</Row>
        <Row label="Consent">{data.consent ? 'Agreed to sign electronically' : 'Not recorded'}</Row>
        <div className="min-w-0 sm:col-span-2">
          <dt className="text-xs text-muted">Browser</dt>
          <dd className="break-words text-sm">{data.userAgent || '—'}</dd>
        </div>
      </dl>
      <details className="mt-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary">
          Document fingerprints (SHA-256)
        </summary>
        <dl className="space-y-2 pb-1">
          {prints.map(([label, hash]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="break-all font-mono text-xs">{hash}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}