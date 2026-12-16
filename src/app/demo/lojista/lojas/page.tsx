import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { StoresManager } from "@/features/lojista/stores-manager";

export const metadata: Metadata = { title: "Lojas da conta — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader title="Lojas da conta" description="Cadastre unidades e escolha qual loja está ativa no painel." />
      <StoresManager />
    </>
  );
}
