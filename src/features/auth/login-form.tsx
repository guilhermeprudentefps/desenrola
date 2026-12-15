"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { PasswordField } from "@/components/ui/password-field";
import { loginSchema, type LoginValues } from "@/lib/validations/auth";
import { resendConfirmationAction, signInAction, type ActionResult } from "./actions";
import { callSafely, hardNavigate } from "./safe-action";

/** Avisos vindos de redirecionamentos (logout, links de e-mail). Texto fixo: nada da URL é exibido. */
const notices: Record<string, { tone: "info" | "success" | "warning"; title: string; text: string }> = {
  saiu: { tone: "success", title: "Você saiu da sua conta", text: "Até a próxima!" },
  "confirme-e-entre": {
    tone: "info",
    title: "Quase lá",
    text: "Se você acabou de confirmar o e-mail em outro navegador ou aparelho, é só entrar com sua senha.",
  },
  "link-expirado": { tone: "warning", title: "Link expirado ou já usado", text: "Entre com sua senha ou peça um novo link." },
  "link-invalido": { tone: "warning", title: "Link inválido", text: "Abra o link mais recente que enviamos por e-mail." },
};

/** Login real (Supabase Auth via Server Action). O destino é decidido no servidor pelo papel do banco. */
export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? undefined;
  const notice = notices[params.get("aviso") ?? ""];
  const [result, setResult] = useState<ActionResult | null>(null);
  const [resent, setResent] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [entering, setEntering] = useState(false);
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = (values: LoginValues) =>
    startTransition(async () => {
      setResent(null);
      setResult(null);
      const res = await callSafely(() => signInAction({ ...values, next }));
      if (res.ok) {
        // Sessão gravada nos cookies pela resposta da action: abre o destino com navegação completa.
        setEntering(true);
        hardNavigate(res.redirectTo);
        return;
      }
      setResult(res);
    });

  const resend = () =>
    startTransition(async () => setResent(await callSafely(() => resendConfirmationAction({ email: getValues("email") }))));

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
      {notice && !result && <Notice tone={notice.tone} title={notice.title}>{notice.text}</Notice>}

      <InputField label="E-mail" type="email" autoComplete="email" inputMode="email" required error={errors.email?.message} {...register("email")} />
      <div className="flex flex-col gap-2">
        <PasswordField label="Senha" autoComplete="current-password" required error={errors.password?.message} {...register("password")} />
        <Link href="/esqueci-senha" className="self-end text-sm font-medium text-brand hover:text-brand-700">Esqueci minha senha</Link>
      </div>

      {result && !result.ok && (
        <Notice
          tone="warning"
          title={result.code === "email_not_confirmed" ? "E-mail ainda não confirmado" : "Não foi possível entrar"}
          action={
            result.code === "email_not_confirmed" ? (
              <Button size="sm" variant="secondary" onClick={resend} disabled={pending}>
                <MailCheck className="size-4" aria-hidden /> Reenviar link de confirmação
              </Button>
            ) : undefined
          }
        >
          {result.message}
          {resent && <span className="mt-2 block font-medium text-ink">{resent.message}</span>}
        </Notice>
      )}

      <Button type="submit" size="lg" fullWidth loading={pending || entering}><LogIn className="size-4" aria-hidden /> Entrar</Button>

      <p className="text-center text-sm text-muted">
        Ainda não tem conta? <Link href="/cadastro" className="font-semibold text-brand hover:text-brand-700">Cadastre-se</Link>
      </p>
      <p className="text-center text-xs text-muted">
        Só quer conhecer? <Link href="/demo/motoboy" className="font-medium underline-offset-4 hover:underline">Demonstração do motoboy</Link> ·{" "}
        <Link href="/demo/lojista" className="font-medium underline-offset-4 hover:underline">do lojista</Link>
      </p>
    </form>
  );
}
