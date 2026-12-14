import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { SignupFlow } from "@/features/auth/signup-flow";

export const metadata: Metadata = { title: "Cadastro de lojista" };

export default function Page() {
  return (
    <>
      <Badge tone="brand" className="self-start">Para estabelecimentos</Badge>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">Cadastro de lojista</h1>
      <p className="mt-2 mb-8 text-muted">Crie sua conta; a primeira loja você cadastra logo no primeiro acesso. O plano fica para depois.</p>
      <SignupFlow role="lojista" />
    </>
  );
}
