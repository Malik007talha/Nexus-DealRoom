import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { CURRENCY } from '../../constants/index.js';
import { toMajor, toMinor } from '../../utils/format.js';
import { productSchema } from '../../validations/product.schema.js';

export function ProductForm({ product, onSubmit, onCancel }) {
  const [formError, setFormError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? { name: product.name, description: product.description, unitPrice: toMajor(product.unitPrice), taxPercent: product.taxBps / 100, active: product.active }
      : { name: '', description: '', unitPrice: '', taxPercent: 0, active: true },
  });

  const submit = handleSubmit(async (v) => {
    setFormError('');
    try {
      await onSubmit({
        name: v.name,
        description: v.description,
        unitPrice: toMinor(v.unitPrice),
        taxBps: Math.round(v.taxPercent * 100),
        ...(product ? { active: v.active } : {}),
      });
    } catch (err) {
      setFormError(err.message);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">{formError}</p>}
      <Input label="Name" {...register('name')} error={errors.name?.message} />
      <Input label="Description (optional)" {...register('description')} error={errors.description?.message} />
      <div className="grid gap-4 min-[420px]:grid-cols-2">
        <Input label={`Unit price (${CURRENCY})`} type="number" inputMode="decimal" step="0.01" min="0" {...register('unitPrice')} error={errors.unitPrice?.message} />
        <Input label="Tax rate (%)" type="number" inputMode="decimal" step="0.01" min="0" {...register('taxPercent')} error={errors.taxPercent?.message} />
      </div>
      {product && (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" {...register('active')} />
          Active (available in new quotations)
        </label>
      )}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>{product ? 'Save changes' : 'Add product'}</Button>
      </div>
    </form>
  );
}
