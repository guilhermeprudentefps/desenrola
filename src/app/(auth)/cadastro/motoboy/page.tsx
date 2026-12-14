import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { SignupFlow } from "@/features/auth/signup-flow";

export const metadata: Metadata = { title: "Cadastro de motoboy" };

export default function Page() {
  return (
    <>
      <Badge tone="success" className="self-start">Gratuito para motoboys</Badge>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">Cadastro de motoboy</h1>
      <p className="mt-2 mb-8 text-muted">Crie sua conta e, no primeiro acesso, monte seu perfil profissional.</p>
      <SignupFlow role="motoboy" />
    </>
  );
}
