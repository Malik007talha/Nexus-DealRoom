import { forwardRef, useId } from 'react';

export const Select = forwardRef(function Select(
  { label, error, hideLabel = false, className = '', children, ...props },
  ref,
) {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-medium'}>
        {label}
      </label>
      <select
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        className={`block min-h-11 w-full rounded-lg border bg-surface px-3 text-base text-text sm:text-sm ${
          error ? 'border-danger' : 'border-border'
        }`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
});
