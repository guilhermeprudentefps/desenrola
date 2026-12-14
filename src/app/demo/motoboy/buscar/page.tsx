import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { DemoStoreBrowser } from "@/features/motoboy/demo-store-browser";

export const metadata: Metadata = { title: "Buscar lojas — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader title="Buscar lojas" description="Explore estabelecimentos de exemplo por cidade e bairro." />
      <DemoNotice>Estas lojas são fictícias. Os filtros funcionam nesta tela, mas não consultam nem gravam dados no Supabase.</DemoNotice>
      <DemoStoreBrowser />
    </>
  );
}
