import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { StoresManager } from "@/features/lojista/stores-manager";

export const metadata: Metadata = { title: "Lojas — Lojista" };

export default function Page() {
  return (
    <>
      <PageHeader title="Minhas lojas" description="Cadastre unidades e escolha qual loja está ativa no painel." />
      <DemoNotice />
      <StoresManager />
    </>
  );
}
