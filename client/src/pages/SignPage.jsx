import { CheckCircle2, Download } from 'lucide-react';
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ProposalDocument } from '../features/signing/ProposalDocument.jsx';
import { SignForm } from '../features/signing/SignForm.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { signingService } from '../services/signing.service.js';
import { formatDate, formatDateTime } from '../utils/format.js';

const linkButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2';

/** Keeps private proposal pages out of search engines. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

function Unavailable({ error, onRetry }) {
  const notFound = error.status === 404;
  const gone = error.status === 410;
  return (
    <div role="alert" className="rounded-xl border border-border bg-surface px-6 py-12 text-center">
      <h1 className="text-xl font-semibold">
        {notFound ? 'This link is not valid' : gone ? 'This proposal is not available' : 'Something went wrong'}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        {notFound ? 'Check that you copied the whole link, or ask the sender for a new one.' : error.message}
      </p>
      {!notFound && !gone && (
        <Button variant="secondary" onClick={onRetry} className="mt-5">Try again</Button>
      )}
    </div>
  );
}

export function SignPage() {
  useNoIndex();
  const { token } = useParams();
  const { data, error, reload } = useFetch(() => signingService.get(token), [token]);

  if (error) return <Unavailable error={error} onRetry={reload} />;
  if (!data) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading proposal">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const { proposal, signature, status, expiresAt } = data;

  if (status === 'signed') {
    return (
      <>
        <section aria-label="Signed" className="mb-6 rounded-xl border border-border bg-success-soft p-4 sm:p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-success" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="text-xl font-semibold">Proposal signed</h1>
              {signature && (
                <p className="mt-1 break-words text-sm">
                  Signed by {signature.signerName} on {formatDateTime(signature.signedAt)}. Thank you.
                </p>
              )}
              <a href={signingService.pdfUrl(token, true)} target="_blank" rel="noreferrer" className={`${linkButton} mt-4`}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download signed PDF
              </a>
            </div>
          </div>
        </section>
        <ProposalDocument proposal={proposal} />
      </>
    );
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="break-words text-2xl font-semibold tracking-tight">Proposal from {proposal.company.name}</h1>
        <p className="mt-1 text-sm text-muted">
          Please review the proposal, then sign at the bottom. This link works until {formatDate(expiresAt)}.
        </p>
        <a href={signingService.pdfUrl(token)} target="_blank" rel="noreferrer" className={`${linkButton} mt-4`}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Download PDF
        </a>
      </div>

      <ProposalDocument proposal={proposal} />

      <section aria-label="Sign" className="mt-6 rounded-xl border border-border bg-surface p-4 sm:p-8">
        <h2 className="mb-4 text-lg font-semibold">Sign this proposal</h2>
        <SignForm token={token} onSigned={reload} />
      </section>
    </>
  );
}