import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/login-form";
import { Spinner } from "@/components/ui/states";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Entrar</h1>
      <p className="mt-2 mb-8 text-muted">Acesse sua conta de motoboy ou lojista.</p>
      {/* useSearchParams (aviso, next) só existe na requisição: fica atrás de Suspense. */}
      <Suspense fallback={<Spinner className="mx-auto" />}>
        <LoginForm />
      </Suspense>
    </>
  );
}
