import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { DemoStoreMap } from "@/features/motoboy/demo-store-map";

export const metadata: Metadata = { title: "Buscar lojas — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader title="Buscar lojas" description="Lojas fictícias com oportunidades abertas, no mapa e em lista, filtradas por estado, cidade e bairros." />
      <DemoNotice>
        Lojas, planos, bairros e distâncias são fictícios. As posições são aproximadas pelo bairro; nada consulta o Supabase nem usa a sua localização.
      </DemoNotice>
      <DemoStoreMap />
    </>
  );
}
