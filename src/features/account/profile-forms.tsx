"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { CourierProfileStep, StoreStep } from "@/features/auth/signup-steps";
import { phoneSchema } from "@/lib/validations/common";
import { emptyStore, type StoreValues } from "@/lib/validations/store";
import type { CourierProfileValues } from "@/lib/validations/auth";
import { z } from "zod";
import { callSafely, hardNavigate } from "@/features/auth/safe-action";
import { createStoreAction, saveCourierProfileAction, updateAccountAction, type SaveResult } from "./actions";

function ResultNotice({ result, success = "Alterações salvas." }: { result: SaveResult | null; success?: string }) {
  if (!result) return null;
  return result.ok
    ? <Notice tone="success">{success}</Notice>
    : <Notice tone="warning" title="Não foi possível salvar">{result.message}</Notice>;
}

/** Perfil profissional do motoboy: criação (onboarding) e edição usam o mesmo formulário. */
export function CourierProfileForm({ defaultValues, mode }: { defaultValues: CourierProfileValues; mode: "onboarding" | "edit" }) {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <CourierProfileStep
      defaultValues={defaultValues}
      submitLabel={mode === "onboarding" ? "Salvar e ir para o painel" : "Salvar perfil"}
      pending={pending}
      error={<ResultNotice result={result} success="Perfil atualizado." />}
      onNext={(values) =>
        startTransition(async () => {
          setResult(null);
          const res = await callSafely(() => saveCourierProfileAction(values, mode === "onboarding" ? { redirectTo: "/motoboy" } : undefined));
          if (res.ok && res.redirectTo) { hardNavigate(res.redirectTo); return; }
          setResult(res);
        })
      }
    />
  );
}

/** Nova loja (primeira loja no onboarding ou lojas adicionais). */
export function StoreCreateForm({ redirectTo, note }: { redirectTo: "/lojista" | "/lojista/lojas"; note?: string }) {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pendingStoreId, setPendingStoreId] = useState<string | undefined>();
  const [values, setValues] = useState<StoreValues>(emptyStore);
  const [pending, startTransition] = useTransition();
  return (
    <StoreStep
      defaultValues={values}
      note={note}
      submitLabel={pendingStoreId ? "Concluir cadastro da loja" : "Cadastrar loja"}
      pending={pending}
      error={<ResultNotice result={result} />}
      onNext={(store) =>
        startTransition(async () => {
          setValues(store);
          setResult(null);
          const res = await callSafely(() => createStoreAction({ store, pendingStoreId }, { redirectTo }));
          if (res.ok && res.redirectTo) { hardNavigate(res.redirectTo); return; }
          if (!res.ok && "storeId" in res && res.storeId) setPendingStoreId(res.storeId);
          setResult(res);
        })
      }
    />
  );
}

const accountFormSchema = z.object({
  fullName: z.string().trim().min(2, "Informe seu nome completo").max(120, "Máximo de 120 caracteres"),
  phone: phoneSchema,
});
type AccountFormValues = z.infer<typeof accountFormSchema>;

/** Dados da conta (nome e celular, privados). E-mail e senha seguem pelo fluxo de autenticação. */
export function AccountForm({ defaultValues }: { defaultValues: AccountFormValues }) {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<AccountFormValues>({ resolver: zodResolver(accountFormSchema), defaultValues });
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={handleSubmit((v) => startTransition(async () => { setResult(null); setResult(await updateAccountAction(v)); }))}
    >
      <InputField label="Nome completo" required autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
      <InputField label="Celular" type="tel" inputMode="tel" required autoComplete="tel" hint="Com DDD. Usado no WhatsApp, se você publicar." error={errors.phone?.message} {...register("phone")} />
      <ResultNotice result={result} />
      <Button type="submit" variant="secondary" loading={pending} className="self-start"><Save className="size-4" aria-hidden /> Salvar dados da conta</Button>
    </form>
  );
}
