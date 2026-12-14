"use client";

import Link from "next/link";
import { legalDoc } from "@/config/legal";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { PasswordField } from "@/components/ui/password-field";
import { CheckboxField, SwitchField } from "@/components/ui/switch";
import { RegionFields } from "@/components/shared/region-fields";
import { StoreFields } from "@/features/stores/store-fields";
import {
  accountSchema, consentSchema, courierProfileSchema,
  type AccountValues, type ConsentValues, type CourierProfileValues,
} from "@/lib/validations/auth";
import { storeSchema, type StoreValues } from "@/lib/validations/store";

type StepProps<T> = {
  defaultValues: T;
  onNext: (values: T) => void;
  onBack?: () => void;
  /** Texto do botão principal (padrão: "Continuar"). */
  submitLabel?: string;
  /** Envio em andamento (desabilita o botão). */
  pending?: boolean;
  /** Mensagem de erro do servidor, exibida acima dos botões. */
  error?: ReactNode;
};

type StepActionsProps = { onBack?: () => void; submitLabel?: string; submitIcon?: boolean; pending?: boolean; error?: ReactNode };

function StepActions({ onBack, submitLabel = "Continuar", submitIcon = true, pending, error }: StepActionsProps) {
  return (
    <>
      {error}
      <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {onBack ? <Button variant="ghost" onClick={onBack} disabled={pending}><ArrowLeft className="size-4" aria-hidden /> Voltar</Button> : <span />}
        <Button type="submit" size="lg" loading={pending}>{submitLabel} {submitIcon && !pending && <ArrowRight className="size-4" aria-hidden />}</Button>
      </div>
    </>
  );
}

export function AccountStep({ defaultValues, onNext }: StepProps<AccountValues>) {
  const { register, handleSubmit, formState: { errors } } = useForm<AccountValues>({ resolver: zodResolver(accountSchema), defaultValues });
  return (
    <form onSubmit={handleSubmit(onNext)} noValidate className="flex flex-col gap-5">
      <InputField label="Nome completo" required autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
      <InputField label="Celular" type="tel" inputMode="tel" required autoComplete="tel" placeholder="(11) 90000-0000" hint="Com DDD. Fica privado até você decidir publicar." error={errors.phone?.message} {...register("phone")} />
      <InputField label="E-mail" type="email" inputMode="email" required autoComplete="email" error={errors.email?.message} {...register("email")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <PasswordField label="Senha" required autoComplete="new-password" hint="8+ caracteres, letras e números" error={errors.password?.message} {...register("password")} />
        <PasswordField label="Confirmar senha" required autoComplete="new-password" error={errors.passwordConfirm?.message} {...register("passwordConfirm")} />
      </div>
      <StepActions />
    </form>
  );
}

export function CourierProfileStep({ defaultValues, onNext, onBack, submitLabel, pending, error }: StepProps<CourierProfileValues>) {
  const { register, handleSubmit, formState: { errors } } = useForm<CourierProfileValues>({ resolver: zodResolver(courierProfileSchema), defaultValues });
  return (
    <form onSubmit={handleSubmit(onNext)} noValidate className="flex flex-col gap-5">
      <InputField label="Nome de exibição" required hint="Como lojistas vão ver você. Ex.: Rafael S." error={errors.displayName?.message} {...register("displayName")} />
      <InputField
        label="Data de nascimento"
        type="date"
        required
        autoComplete="bday"
        hint="Privada: lojistas veem só a sua idade."
        error={errors.birthDate?.message}
        {...register("birthDate")}
      />
      <RegionFields
        state={register("state")} city={register("city")} neighborhood={register("neighborhood")}
        errors={{ state: errors.state?.message, city: errors.city?.message, neighborhood: errors.neighborhood?.message }}
        hint="Região onde você quer trabalhar. Não pedimos endereço residencial."
      />
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">Canais de contato visíveis para lojistas</p>
        <SwitchField label="Permitir contato por WhatsApp" description="Lojas com assinatura podem solicitar seu WhatsApp (o celular da conta)." {...register("showWhatsapp")} />
        <SwitchField label="Permitir ligações" description="Lojas com assinatura podem solicitar seu número para ligar." {...register("showPhone")} />
        <p className="text-xs text-muted">Você pode mudar isso quando quiser. Por padrão, nada é publicado.</p>
      </div>
      <StepActions onBack={onBack} submitLabel={submitLabel} pending={pending} error={error} />
    </form>
  );
}

export function StoreStep({ defaultValues, onNext, onBack, submitLabel, pending, error, note = "Você poderá cadastrar outras lojas depois, na mesma conta." }: StepProps<StoreValues> & { note?: string }) {
  const { register, handleSubmit, formState: { errors } } = useForm<StoreValues>({ resolver: zodResolver(storeSchema), defaultValues });
  return (
    <form onSubmit={handleSubmit(onNext)} noValidate className="flex flex-col gap-5">
      <StoreFields register={register} errors={errors} />
      {note && <p className="text-xs text-muted">{note}</p>}
      <StepActions onBack={onBack} submitLabel={submitLabel} pending={pending} error={error} />
    </form>
  );
}

export function ConsentStep({ defaultValues, onNext, onBack, summary, pending, error }: StepProps<ConsentValues> & { summary: ReactNode }) {
  const { register, handleSubmit, formState: { errors } } = useForm<ConsentValues>({ resolver: zodResolver(consentSchema), defaultValues });
  return (
    <form onSubmit={handleSubmit(onNext)} noValidate className="flex flex-col gap-5">
      <div className="rounded-2xl border border-line bg-white p-4">{summary}</div>
      <CheckboxField
        error={errors.acceptTerms?.message}
        label={<>Li e aceito os <Link href="/termos" target="_blank" className="font-semibold text-brand underline-offset-2 hover:underline">Termos de Uso</Link> e a <Link href="/privacidade" target="_blank" className="font-semibold text-brand underline-offset-2 hover:underline">Política de Privacidade</Link>. <span className="text-muted">(Versão {legalDoc("termos").version}, em revisão jurídica.)</span></>}
        {...register("acceptTerms")}
      />
      <p className="flex gap-2 text-xs text-muted">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        O Desenrola conecta lojas e motoboys. Não é aplicativo de entregas e não intermedeia pagamentos entre vocês.
      </p>
      <StepActions onBack={onBack} submitLabel="Criar conta" submitIcon={false} pending={pending} error={error} />
      <p className="text-center text-sm text-muted">Já tem conta? <Link href="/entrar" className="font-semibold text-brand hover:text-brand-700">Entrar</Link></p>
    </form>
  );
}
