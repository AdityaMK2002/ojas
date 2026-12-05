import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export const inputClass =
  "w-full border border-line bg-paper px-4 py-3 text-sm outline-none transition-colors placeholder:text-stone/70 focus:border-ink disabled:bg-bone";

type FieldShell = { label: string; error?: string; hint?: string; className?: string };

function Shell({ id, label, error, hint, className, children }: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label mb-2 block text-stone">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-xs text-clay">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-stone">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ label, error, hint, className, ...props }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} className={cn(inputClass, error && "border-clay")} {...props} />
    </Shell>
  );
}

export function Select({ label, error, hint, className, children, ...props }: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <select id={id} aria-invalid={!!error} className={cn(inputClass, error && "border-clay")} {...props}>
        {children}
      </select>
    </Shell>
  );
}

export function Textarea({ label, error, hint, className, ...props }: FieldShell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <textarea id={id} aria-invalid={!!error} className={cn(inputClass, "min-h-28 resize-y", error && "border-clay")} {...props} />
    </Shell>
  );
}
