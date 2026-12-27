import React from 'react';
import { cn } from '@/utils/cn';

interface FormSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export const FormSelect = React.forwardRef<HTMLSelectElement, FormSelectProps>(
  ({ label, id, error, hint, className, children, ...props }, ref) => {
    const selectId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    return (
      <div>
        <label htmlFor={selectId} className="block text-xs font-semibold text-text-soft">
          {label}
          {hint && (
            <span className="ml-1.5 font-normal text-lime-700 dark:text-[#C8FF2E]">
              {hint}
            </span>
          )}
        </label>
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'mt-1.5 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-sm text-text-main transition focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]',
            error ? 'border-rose-500/70' : '',
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{error}</p>}
      </div>
    );
  }
);

FormSelect.displayName = 'FormSelect';
