import React from 'react';
import { cn } from '@/utils/cn';

interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const FormTextarea = React.forwardRef<HTMLTextAreaElement, FormTextareaProps>(
  ({ label, id, error, hint, className, ...props }, ref) => {
    const textareaId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    return (
      <div>
        <label htmlFor={textareaId} className="block text-xs font-semibold text-text-soft">
          {label}
          {hint && <span className="ml-1.5 font-normal text-text-muted">{hint}</span>}
        </label>
        <textarea
          ref={ref}
          id={textareaId}
          className={cn(
            'mt-1.5 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-sm text-text-main placeholder-text-muted/60 transition focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]',
            error ? 'border-rose-500/70' : '',
            className
          )}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{error}</p>}
      </div>
    );
  }
);

FormTextarea.displayName = 'FormTextarea';
