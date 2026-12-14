import { Suspense } from "react";
import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/features/auth/password-forms";
import { Spinner } from "@/components/ui/states";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Recuperar senha</h1>
      <p className="mt-2 mb-8 text-muted">Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.</p>
      <Suspense fallback={<Spinner className="mx-auto" />}>
        <ForgotPasswordForm />
      </Suspense>
    </>
  );
}
