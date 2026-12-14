import type { Metadata } from "next";
import Link from "next/link";
import { Motorbike, Store } from "lucide-react";
import { RoleChoice } from "@/components/shared/role-choice";

export const metadata: Metadata = { title: "Criar conta" };

export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Criar conta</h1>
      <p className="mt-2 mb-8 text-muted">Como você vai usar o Desenrola?</p>
      <div className="flex flex-col gap-3">
        <RoleChoice href="/cadastro/motoboy" icon={Motorbike} title="Sou motoboy" description="Gratuito. Perfil profissional, disponibilidade e oportunidades da região." highlight />
        <RoleChoice href="/cadastro/lojista" icon={Store} title="Sou lojista" description="Encontre motoboys da região e publique oportunidades para a sua loja." />
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        Já tem conta? <Link href="/entrar" className="font-semibold text-brand hover:text-brand-700">Entrar</Link>
      </p>
    </>
  );
}
