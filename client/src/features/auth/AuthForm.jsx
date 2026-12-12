import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';

/** Shared by login and register. `fields` is a list of { name, label, type, autoComplete }. */
export function AuthForm({ schema, fields, submitLabel, onSubmit, afterFields }) {
  const [formError, setFormError] = useState('');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const submit = handleSubmit(async (values) => {
    setFormError('');
    try {
      await onSubmit(values);
    } catch (err) {
      // Show server-side field errors next to the field; anything else goes in the banner.
      const fieldErrors = err.details?.filter((d) => d.field);
      if (fieldErrors?.length) {
        fieldErrors.forEach((d) => setError(d.field, { message: d.message }));
      } else {
        setFormError(err.message);
      }
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">
          {formError}
        </p>
      )}
      {fields.map((f) => (
        <Input key={f.name} {...f} {...register(f.name)} error={errors[f.name]?.message} />
      ))}
      { afterFields}
      <Button type="submit" loading={isSubmitting} className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
}
