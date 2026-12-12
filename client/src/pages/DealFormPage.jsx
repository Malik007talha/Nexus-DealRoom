import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/States.jsx';
import { ROLES } from '../constants/index.js';
import { DealForm } from '../features/deals/DealForm.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../hooks/useToast.js';
import { dealsService } from '../services/deals.service.js';

/** One page for both creating (/deals/new) and editing (/deals/:id/edit). */
export function DealFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const isManager = user.role === ROLES.SALES_MANAGER;

  const deal = useFetch(() => (editing ? dealsService.get(id) : Promise.resolve(null)), [id]);
  const reps = useFetch(() => (isManager ? dealsService.reps() : Promise.resolve(null)), [isManager]);

  const goBack = () => navigate(editing ? `/deals/${id}` : '/deals');

  const save = async (payload) => {
    const saved = editing ? await dealsService.update(id, payload) : await dealsService.create(payload);
    toast.success(editing ? 'Deal updated' : 'Deal created');
    navigate(`/deals/${saved.id}`);
  };

  const error = deal.error || reps.error;
  const ready = !deal.loading && !reps.loading;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={editing ? 'Edit deal' : 'New deal'} />
      {error ? (
        <ErrorState error={error} onRetry={() => { deal.reload(); reps.reload(); }} />
      ) : !ready ? (
        <div className="space-y-4" role="status" aria-label="Loading form">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}
        </div>
      ) : editing && deal.data.stage === 'Won' ? (
        <ErrorState error={{ message: 'This deal is won and locked, so it can no longer be edited.' }} />
      ) : (
        <div className="rounded-xl border border-border bg-surface p-4 sm:p-6">
          <DealForm
            deal={deal.data}
            reps={reps.data}
            submitLabel={editing ? 'Save changes' : 'Create deal'}
            onSubmit={save}
            onCancel={goBack}
          />
        </div>
      )}
    </div>
  );
}
