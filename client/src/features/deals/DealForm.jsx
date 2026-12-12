import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { CURRENCY } from '../../constants/index.js';
import { dealSchema } from '../../validations/deal.schema.js';
import { toMajor, toMinor } from '../../utils/format.js';

const toFormValues = (deal) =>
  deal
    ? {
        title: deal.title,
        clientName: deal.client.name,
        clientCompany: deal.client.company,
        clientEmail: deal.client.email,
        value: toMajor(deal.value),
        owner: deal.owner?.id ?? '',
      }
    : { title: '', clientName: '', clientCompany: '', clientEmail: '', value: '', owner: '' };

/** `reps` is passed only for managers, who must choose the owning sales rep. */
export function DealForm({ deal, reps, submitLabel, onSubmit, onCancel }) {
  const [formError, setFormError] = useState('');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(dealSchema), defaultValues: toFormValues(deal) });

  const submit = handleSubmit(async (v) => {
    if (reps && !v.owner) return setError('owner', { message: 'Choose a sales representative' });
    setFormError('');
    const payload = {
      title: v.title,
      client: { name: v.clientName, company: v.clientCompany, email: v.clientEmail },
      value: toMinor(v.value),
      ...(reps ? { owner: v.owner } : {}),
    };
    try {
      await onSubmit(payload);
    } catch (err) {
      setFormError(err.message);
    }
    return undefined;
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">{formError}</p>
      )}
      <Input label="Deal title" {...register('title')} error={errors.title?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Client name" {...register('clientName')} error={errors.clientName?.message} />
        <Input label="Client company" {...register('clientCompany')} error={errors.clientCompany?.message} />
        <Input
          label="Client email"
          type="email"
          inputMode="email"
          {...register('clientEmail')}
          error={errors.clientEmail?.message}
          hint="Used later to send the proposal."
        />
        <Input
          label={`Deal value (${CURRENCY})`}
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          {...register('value')}
          error={errors.value?.message}
        />
      </div>
      {reps && (
        <Select label="Sales representative" {...register('owner')} error={errors.owner?.message}>
          <option value="">Choose a representative</option>
          {reps.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </Select>
      )}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>{submitLabel}</Button>
      </div>
    </form>
  );
}
