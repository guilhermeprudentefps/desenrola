import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { CourierSearch } from "@/features/lojista/courier-search";

export const metadata: Metadata = { title: "Buscar motoboys — Lojista" };

export default function Page() {
  return (
    <>
      <PageHeader title="Buscar motoboys" description="Motoboys da região da loja ativa, com disponibilidade e canais de contato autorizados." />
      <DemoNotice />
      <CourierSearch />
    </>
  );
}
