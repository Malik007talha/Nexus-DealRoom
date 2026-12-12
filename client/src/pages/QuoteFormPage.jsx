import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/States.jsx';
import { ROLES } from '../constants/index.js';
import { QuoteBuilder } from '../features/quotes/QuoteBuilder.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../hooks/useToast.js';
import { dealsService } from '../services/deals.service.js';
import { productsService } from '../services/products.service.js';
import { quotesService } from '../services/quotes.service.js';

/** /deals/:dealId/quotes/new creates; /quotes/:id/edit changes a draft or rejected quotation. */
export function QuoteFormPage() {
  const { dealId, id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();

  const quote = useFetch(() => (editing ? quotesService.get(id).then((r) => r.quotation) : Promise.resolve(null)), [id]);
  const deal = useFetch(() => (editing ? Promise.resolve(null) : dealsService.get(dealId)), [dealId, editing]);
  const products = useFetch(() => productsService.list(), []);

  const error = quote.error || deal.error || products.error;
  const ready = !quote.loading && !deal.loading && !products.loading;
  const dealInfo = editing ? quote.data?.deal : deal.data;
  const dealId2 = editing ? dealInfo?.id : dealId;

  const save = async (payload, submit) => {
    const saved = editing
      ? await quotesService.update(id, payload)
      : await quotesService.create({ deal: dealId, ...payload });
    if (submit) {
      try {
        await quotesService.submit(saved.id);
        toast.success('Submitted for approval');
      } catch (err) {
        toast.error(`Saved as a draft, but it could not be submitted: ${err.message}`);
      }
    } else {
      toast.success('Draft saved');
    }
    navigate(`/quotes/${saved.id}`);
  };

  let body;
  if (error) {
    body = <ErrorState error={error} onRetry={() => { quote.reload(); deal.reload(); products.reload(); }} />;
  } else if (!ready) {
    body = (
      <div className="space-y-4" role="status" aria-label="Loading quotation form">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    );
  } else if (editing && !['draft', 'rejected'].includes(quote.data.status)) {
    body = <ErrorState error={{ message: 'Only draft or rejected quotations can be edited.' }} />;
  } else if (!editing && ['Won', 'Lost'].includes(deal.data.stage)) {
    body = <ErrorState error={{ message: `This deal is ${deal.data.stage.toLowerCase()}, so it cannot take new quotations.` }} />;
  } else {
    body = (
      <QuoteBuilder
        quote={quote.data}
        products={products.data}
        isManager={user.role === ROLES.SALES_MANAGER}
        onSave={save}
        onCancel={() => navigate(editing ? `/quotes/${id}` : `/deals/${dealId2}`)}
      />
    );
  }

  return (
    <>
      <PageHeader
        title={editing ? `Edit ${quote.data?.number ?? 'quotation'}` : 'New quotation'}
        description={dealInfo ? `${dealInfo.title} · ${dealInfo.client.company || dealInfo.client.name}` : undefined}
      />
      {body}
    </>
  );
}
