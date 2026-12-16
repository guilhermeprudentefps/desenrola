"use client";

import type { ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Megaphone } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { InputField, TextareaField } from "@/components/ui/field";
import { RegionFields } from "@/components/shared/region-fields";
import { parseMoney } from "@/lib/validations/common";
import { opportunitySchema, type OpportunityValues } from "@/lib/validations/opportunity";
import { cn } from "@/lib/utils/cn";
import { OpportunityCard } from "./opportunity-card";

type EditorProps = {
  storeId: string;
  storeName: string;
  defaultValues: OpportunityValues;
  onSubmit: (values: OpportunityValues) => void | Promise<void>;
  submitLabel?: string;
  cancelHref: string;
  pending?: boolean;
  /** Mensagem do servidor (acima dos botões). */
  error?: ReactNode;
  /** Texto extra abaixo da pré-visualização. */
  aside?: ReactNode;
};

/** Formulário de oportunidade com pré-visualização (publicar, republicar e editar; demonstração e área real). */
export function OpportunityEditor({ storeId, storeName, defaultValues, onSubmit, submitLabel = "Publicar oportunidade", cancelHref, pending, error, aside }: EditorProps) {
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<OpportunityValues>({
    resolver: zodResolver(opportunitySchema),
    defaultValues,
  });
  const draft = useWatch({ control });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
        <Card className="flex flex-col gap-5">
          <div>
            <CardTitle>Oportunidade</CardTitle>
            <CardDescription>Publicada por <strong className="text-ink">{storeName}</strong>.</CardDescription>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Modalidade <span className="text-brand" aria-hidden>*</span></legend>
            <div className="grid grid-cols-2 gap-3">
              {([["fixo", "Fixo", "Turnos recorrentes"], ["freelancer", "Freelancer", "Turnos avulsos"]] as const).map(([v, label, hint]) => (
                <label key={v} className={cn("flex cursor-pointer flex-col rounded-xl border-2 p-4 transition-colors has-focus-visible:ring-4 has-focus-visible:ring-brand/30", draft.modality === v ? "border-brand bg-brand-50" : "border-line bg-white hover:border-ink/20")}>
                  <input type="radio" value={v} className="sr-only" {...register("modality")} />
                  <span className="font-semibold">{label}</span>
                  <span className="text-xs text-muted">{hint}</span>
                </label>
              ))}
            </div>
            {errors.modality && <p role="alert" className="mt-1.5 text-xs font-medium text-danger">{errors.modality.message}</p>}
          </fieldset>
          <InputField label="Turno" required placeholder="Ex.: Seg. a sex., 18h às 23h" maxLength={120} error={errors.shift?.message} {...register("shift")} />
        </Card>

        <Card className="flex flex-col gap-5">
          <div>
            <CardTitle>Remuneração</CardTitle>
            <CardDescription>Obrigatória: toda oportunidade informa o valor oferecido.</CardDescription>
          </div>
          <TextareaField label="Como é a remuneração" required placeholder="Ex.: Diária de R$ 120,00 + R$ 1,50 por km" maxLength={300} className="min-h-20" error={errors.remuneration?.message} {...register("remuneration")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField label="Diária (R$)" inputMode="decimal" placeholder="Opcional" hint="Destaque no cartão" error={errors.payDaily?.message} {...register("payDaily")} />
            <InputField label="Valor por km (R$)" inputMode="decimal" placeholder="Opcional" hint="Destaque no cartão" error={errors.payPerKm?.message} {...register("payPerKm")} />
          </div>
        </Card>

        <Card className="flex flex-col gap-5">
          <div>
            <CardTitle>Local e detalhes</CardTitle>
            <CardDescription>Por padrão, a região da loja.</CardDescription>
          </div>
          <RegionFields
            state={register("state")} city={register("city")} neighborhood={register("neighborhood")}
            errors={{ state: errors.state?.message, city: errors.city?.message, neighborhood: errors.neighborhood?.message }}
          />
          <TextareaField label="Descrição" hint="Opcional. Até 2000 caracteres." maxLength={2000} error={errors.description?.message} {...register("description")} />
        </Card>

        {error}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <ButtonLink href={cancelHref} variant="ghost">Cancelar</ButtonLink>
          <Button type="submit" size="lg" loading={pending ?? isSubmitting}><Megaphone className="size-4" aria-hidden /> {submitLabel}</Button>
        </div>
      </form>

      <aside className="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start" aria-label="Pré-visualização">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Como motoboys vão ver</p>
        <OpportunityCard
          opportunity={{
            id: "preview", storeId, storeName,
            state: draft.state || "—", city: draft.city || "—", neighborhood: draft.neighborhood || "—",
            modality: draft.modality ?? "fixo", shift: draft.shift || "Turno a definir", remuneration: draft.remuneration || "Remuneração a definir",
            payDaily: safeMoney(draft.payDaily), payPerKm: safeMoney(draft.payPerKm), description: draft.description ?? "",
            status: "aberta", publishedLabel: "agora mesmo", republishedFrom: null, rootOpportunityId: null,
          }}
        />
        {aside ?? <p className="text-xs text-muted">O prazo padrão de expiração ainda será definido. Por enquanto, você encerra a oportunidade quando ela for preenchida.</p>}
      </aside>
    </div>
  );
}

function safeMoney(v: string | undefined) {
  if (!v || !/^\d{1,8}([.,]\d{1,2})?$/.test(v.trim())) return null;
  const n = parseMoney(v);
  return n && n > 0 ? n : null;
}
