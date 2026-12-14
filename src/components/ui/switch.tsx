import { useId, type ComponentProps, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type ToggleProps = Omit<ComponentProps<"input">, "type"> & { label: ReactNode; description?: ReactNode };

/** Interruptor acessível (checkbox nativo com role="switch"); compatível com {...register("campo")}. */
export function SwitchField({ label, description, className, id: idProp, ...rest }: ToggleProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  return (
    <label htmlFor={id} className={cn("flex cursor-pointer items-start justify-between gap-4 rounded-control border border-line bg-white p-4 transition-colors hover:border-ink/20 has-checked:border-brand/40 has-checked:bg-brand-50/40", className)}>
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {description && <span className="text-xs text-muted">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" {...rest} />
        <span aria-hidden className="h-6 w-11 rounded-full bg-ink/15 transition-colors peer-checked:bg-brand peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand" />
        <span aria-hidden className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

type CheckboxProps = Omit<ComponentProps<"input">, "type"> & { label: ReactNode; error?: string };

export function CheckboxField({ label, error, className, id: idProp, ...rest }: CheckboxProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm">
        <span className="relative mt-0.5 inline-flex shrink-0">
          <input id={id} type="checkbox" aria-invalid={!!error || undefined} aria-describedby={errorId} className="peer sr-only" {...rest} />
          <span aria-hidden className="grid size-5 place-items-center rounded-md border-2 border-ink/25 bg-white transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand peer-aria-invalid:border-danger" />
          <Check aria-hidden className="pointer-events-none absolute inset-0 m-auto size-3.5 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} />
        </span>
        <span>{label}</span>
      </label>
      {error && <p id={errorId} role="alert" className="pl-8 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
