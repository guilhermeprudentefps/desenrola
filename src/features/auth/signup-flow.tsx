"use client";

import { useState, useTransition } from "react";
import { MailCheck } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { AccountValues, ConsentValues } from "@/lib/validations/auth";
import { JourneyProgress, NextSteps } from "@/features/onboarding/journey";
import { resendConfirmationAction, signUpAction, type ActionResult } from "./actions";
import { callSafely, hardNavigate } from "./safe-action";
import { AccountStep, ConsentStep } from "./signup-steps";

type Role = "motoboy" | "lojista";

const emptyAccount: AccountValues = { fullName: "", phone: "", email: "", password: "", passwordConfirm: "" };
const emptyConsent: ConsentValues = { acceptTerms: false };

const stepTitles = ["Seus dados", "Revisar e aceitar"];
const stepHints = [
  "Leva menos de um minuto. Você vai usar o e-mail e a senha para entrar.",
  "Confira os dados. Depois de criar a conta, enviaremos um link de confirmação para o seu e-mail.",
];

const nextStepText: Record<Role, string> = {
  motoboy: "Depois de confirmar o e-mail e entrar, você completa o perfil profissional (região e canais de contato).",
  lojista: "Depois de confirmar o e-mail e entrar, você cadastra sua loja.",
};

/**
 * Cadastro real (Supabase Auth). A confirmação de e-mail é obrigatória no projeto, então
 * não existe sessão logo após o cadastro: o perfil profissional / a loja são gravados no
 * primeiro acesso (`/bem-vindo`), já com a sessão do usuário e sob RLS.
 */
export function SignupFlow({ role }: { role: Role }) {
  const [step, setStep] = useState(0);
  const [account, setAccount] = useState(emptyAccount);
  const [consent, setConsent] = useState(emptyConsent);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  if (result?.ok) return <SignupDone role={role} email={account.email} />;

  const go = (n: number) => { setStep(n); setResult(null); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const submit = (values: ConsentValues) => {
    setConsent(values);
    startTransition(async () => {
      const res = await callSafely(() => signUpAction({ role, account, consent: values }));
      if (res.ok && res.redirectTo) {
        // Projeto sem confirmação de e-mail: já está logado, segue para completar o perfil.
        hardNavigate(res.redirectTo);
        return;
      }
      setResult(res);
      if (res.ok) window.scrollTo({ top: 0 });
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <JourneyProgress role={role} current={0} />

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">Parte {step + 1} de {stepTitles.length}</p>
        <h2 className="mt-1 text-xl font-bold">{stepTitles[step]}</h2>
        <p className="mt-1 text-sm text-muted">{stepHints[step]}</p>
      </div>

      {step === 0 && <AccountStep defaultValues={account} onNext={(v) => { setAccount(v); go(1); }} />}
      {step === 1 && (
        <ConsentStep
          defaultValues={consent}
          onBack={() => go(0)}
          onNext={submit}
          pending={pending}
          error={result && !result.ok ? <Notice tone="warning" title="Não foi possível criar a conta">{result.message}</Notice> : null}
          summary={
            <div className="flex flex-col gap-4">
              <dl className="grid gap-3 text-sm">
                <SummaryRow label="Perfil" value={role === "motoboy" ? "Motoboy" : "Lojista"} />
                <SummaryRow label="Nome" value={account.fullName} />
                <SummaryRow label="E-mail" value={account.email} />
                <SummaryRow label="Celular" value={account.phone} />
              </dl>
              <p className="border-t border-line pt-3 text-xs text-muted">{nextStepText[role]}</p>
            </div>
          }
        />
      )}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="truncate text-right font-medium">{value}</dd>
    </div>
  );
}

function SignupDone({ role, email }: { role: Role; email: string }) {
  const [resent, setResent] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-6">
    <JourneyProgress role={role} current={1} />
    <div className="flex flex-col items-center gap-4 rounded-card border border-line bg-white px-6 py-10 text-center shadow-card">
      <span className="grid size-16 place-items-center rounded-2xl bg-status-50 text-status-700"><MailCheck className="size-8" aria-hidden /></span>
      <h2 className="text-2xl font-bold">Confirme seu e-mail</h2>
      <p className="max-w-sm text-sm text-muted">
        Enviamos um link de confirmação para <strong className="break-all text-ink">{email}</strong>. Abra o link
        {" "}<strong className="text-ink">neste mesmo navegador</strong> para entrar direto. Não chegou? Confira o spam.
      </p>
      <div className="w-full max-w-sm rounded-2xl bg-ice p-4">
        <p className="mb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted">Próximas etapas</p>
        <NextSteps role={role} from={1} />
      </div>
      {resent && <Notice tone={resent.ok ? "success" : "warning"} className="text-left">{resent.message}</Notice>}
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button variant="secondary" loading={pending} onClick={() => startTransition(async () => setResent(await callSafely(() => resendConfirmationAction({ email }))))}>
          Reenviar link
        </Button>
        <ButtonLink href="/entrar">Ir para o login</ButtonLink>
      </div>
    </div>
    </div>
  );
}
