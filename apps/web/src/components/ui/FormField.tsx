'use client';

import React from 'react';

export function FormField({
  label,
  error,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  const describedBy = error ? `${htmlFor ?? label}-error` : undefined;
  return (
    <label className="block" htmlFor={htmlFor}>
      <span className="mb-1 block text-xs font-semibold text-slate-700">{label}</span>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<{ 'aria-describedby'?: string; 'aria-invalid'?: boolean }>, {
            'aria-describedby': describedBy,
            'aria-invalid': Boolean(error),
          })
        : children}
      {error ? (
        <span id={describedBy} role="alert" className="mt-1 block text-xs text-red-600">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

export default FormField;
