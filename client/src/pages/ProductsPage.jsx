import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/ui/Button.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState, ErrorState } from '../components/ui/States.jsx';
import { ProductForm } from '../features/products/ProductForm.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../hooks/useToast.js';
import { productsService } from '../services/products.service.js';
import { formatBps, formatMoney } from '../utils/format.js';

function ActiveTag({ active }) {
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${active ? 'border-transparent bg-success-soft text-success' : 'border-border bg-surface-2 text-muted'}`}>
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

export function ProductsPage() {
  const toast = useToast();
  const { data: products, error, reload } = useFetch(() => productsService.list(true), []);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, product = edit

  const save = async (payload) => {
    if (editing.id) await productsService.update(editing.id, payload);
    else await productsService.create(payload);
    toast.success(editing.id ? 'Product updated' : 'Product added');
    setEditing(null);
    reload();
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="The catalogue sales reps build quotations from. Prices are set here only."
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New product
          </Button>
        }
      />

      {error && !products ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !products ? (
        <div className="space-y-3" role="status" aria-label="Loading products">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          title="No products yet"
          description="Add what you sell, with its price and tax rate, so reps can build quotations."
          action={<Button onClick={() => setEditing({})}>New product</Button>}
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-2 text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Product</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Unit price</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Tax</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="max-w-[20rem] px-4 py-3">
                      <p className="truncate font-medium">{p.name}</p>
                      {p.description && <p className="truncate text-xs text-muted">{p.description}</p>}
                    </td>
                    <td className="num whitespace-nowrap px-4 py-3 text-right">{formatMoney(p.unitPrice)}</td>
                    <td className="num px-4 py-3 text-right">{formatBps(p.taxBps)}</td>
                    <td className="px-4 py-3"><ActiveTag active={p.active} /></td>
                    <td className="px-4 py-2 text-right"><Button variant="ghost" onClick={() => setEditing(p)}>Edit</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {products.map((p) => (
              <li key={p.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 break-words font-medium">{p.name}</p>
                  <ActiveTag active={p.active} />
                </div>
                {p.description && <p className="mt-1 break-words text-sm text-muted">{p.description}</p>}
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="num text-sm">{formatMoney(p.unitPrice)} <span className="text-muted">· tax {formatBps(p.taxBps)}</span></p>
                  <Button variant="secondary" onClick={() => setEditing(p)}>Edit</Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit product' : 'New product'} onClose={() => setEditing(null)}>
          <ProductForm product={editing.id ? editing : null} onSubmit={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </>
  );
}
