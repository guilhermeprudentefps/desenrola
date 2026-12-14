import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

const control =
  "w-full rounded-control border border-line bg-white px-4 text-base text-ink placeholder:text-muted/70 transition-colors focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15 aria-invalid:border-danger aria-invalid:focus:ring-danger/15 disabled:bg-ice disabled:text-muted";

type FieldWrapperProps = { label: string; hint?: string; error?: string; required?: boolean; children: (ids: { id: string; describedBy?: string }) => ReactNode };

function FieldWrapper({ label, hint, error, required, children }: FieldWrapperProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required && <span className="text-brand" aria-hidden> *</span>}
      </label>
      {children({ id, describedBy })}
      {hint && !error && <p id={hintId} className="text-xs text-muted">{hint}</p>}
      {error && <p id={errorId} role="alert" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

type InputFieldProps = ComponentProps<"input"> & { label: string; hint?: string; error?: string };

/** Compatível com React Hook Form via {...register("campo")} (ref é prop no React 19). */
export function InputField({ label, hint, error, required, className, ...rest }: InputFieldProps) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} required={required}>
      {({ id, describedBy }) => (
        <input id={id} required={required} aria-invalid={!!error || undefined} aria-describedby={describedBy} className={cn(control, "h-12", className)} {...rest} />
      )}
    </FieldWrapper>
  );
}

type SelectFieldProps = ComponentProps<"select"> & { label: string; hint?: string; error?: string };

export function SelectField({ label, hint, error, required, className, children, ...rest }: SelectFieldProps) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} required={required}>
      {({ id, describedBy }) => (
        <select id={id} required={required} aria-invalid={!!error || undefined} aria-describedby={describedBy} className={cn(control, "h-12 appearance-none", className)} {...rest}>
          {children}
        </select>
      )}
    </FieldWrapper>
  );
}

type TextareaFieldProps = ComponentProps<"textarea"> & { label: string; hint?: string; error?: string };

export function TextareaField({ label, hint, error, required, className, ...rest }: TextareaFieldProps) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} required={required}>
      {({ id, describedBy }) => (
        <textarea id={id} required={required} aria-invalid={!!error || undefined} aria-describedby={describedBy} className={cn(control, "min-h-28 py-3", className)} {...rest} />
      )}
    </FieldWrapper>
  );
}
