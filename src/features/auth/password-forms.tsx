"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { PasswordField } from "@/components/ui/password-field";
import { emailSchema, newPasswordSchema, type EmailValues, type NewPasswordValues } from "@/lib/validations/auth";
import { requestPasswordResetAction, updatePasswordAction, type ActionResult } from "./actions";
import { callSafely, hardNavigate } from "./safe-action";

/** Pede o link de recuperação. Resposta sempre neutra (não revela se o e-mail existe). */
export function ForgotPasswordForm() {
  const expired = useSearchParams().get("aviso") === "link-expirado";
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<EmailValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });

  if (result?.ok) {
    return (
      <Notice tone="success" title="Confira seu e-mail" action={<Link href="/entrar" className="text-sm font-semibold text-brand hover:text-brand-700">Voltar ao login</Link>}>
        {result.message} Abra o link neste mesmo navegador. Ele vale por tempo limitado.
      </Notice>
    );
  }

  return (
    <form onSubmit={handleSubmit((v) => startTransition(async () => setResult(await callSafely(() => requestPasswordResetAction(v)))))} noValidate className="flex flex-col gap-5">
      {expired && !result && <Notice tone="warning" title="Link expirado ou já usado">Peça um novo link abaixo.</Notice>}
      <InputField label="E-mail da conta" type="email" autoComplete="email" inputMode="email" required error={errors.email?.message} {...register("email")} />
      {result && !result.ok && <Notice tone="warning">{result.message}</Notice>}
      <Button type="submit" size="lg" fullWidth loading={pending}><Send className="size-4" aria-hidden /> Enviar link</Button>
      <p className="text-center text-sm text-muted">
        Lembrou a senha? <Link href="/entrar" className="font-semibold text-brand hover:text-brand-700">Entrar</Link>
      </p>
    </form>
  );
}

/** Define a nova senha (sessão aberta pelo link de recuperação). */
export function ResetPasswordForm() {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", passwordConfirm: "" },
  });

  return (
    <form onSubmit={handleSubmit((v) => startTransition(async () => {
      const res = await callSafely(() => updatePasswordAction(v));
      if (res.ok) { hardNavigate(res.redirectTo); return; }
      setResult(res);
    }))} noValidate className="flex flex-col gap-5">
      <PasswordField label="Nova senha" required autoComplete="new-password" hint="8+ caracteres, letras e números" error={errors.password?.message} {...register("password")} />
      <PasswordField label="Confirmar nova senha" required autoComplete="new-password" error={errors.passwordConfirm?.message} {...register("passwordConfirm")} />
      {result && !result.ok && <Notice tone="warning">{result.message}</Notice>}
      <Button type="submit" size="lg" fullWidth loading={pending}><KeyRound className="size-4" aria-hidden /> Salvar nova senha</Button>
    </form>
  );
}
