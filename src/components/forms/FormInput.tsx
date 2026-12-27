import React from 'react';
import { cn } from '@/utils/cn';

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  rightElement?: React.ReactNode;
}

export const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ label, id, error, hint, rightElement, className, ...props }, ref) => {
    const inputId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    return (
      <div>
        <label htmlFor={inputId} className="block text-xs font-semibold text-text-soft">
          {label}
          {hint && (
            <span className="ml-1.5 font-normal text-lime-700 dark:text-[#C8FF2E]">
              {hint}
            </span>
          )}
        </label>
        <div className="relative mt-1.5">
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-sm text-text-main placeholder-text-muted/60 transition focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]',
              rightElement ? 'pr-10' : '',
              error ? 'border-rose-500/70' : '',
              className
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightElement}</div>
          )}
        </div>
        {error && <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{error}</p>}
      </div>
    );
  }
);

FormInput.displayName = 'FormInput';
