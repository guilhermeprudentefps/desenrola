import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { DemoInterests } from "@/features/motoboy/demo-interests";

export const metadata: Metadata = { title: "Interesses — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader title="Filas de interesse" description="Veja as lojas demonstrativas em cuja fila o motoboy entrou." />
      <DemoNotice>Esta fila é fictícia, muda só nesta sessão e não grava interesses no Supabase.</DemoNotice>
      <DemoInterests />
    </>
  );
}
