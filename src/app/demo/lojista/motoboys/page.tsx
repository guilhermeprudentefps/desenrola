import type { Metadata } from "next";
import { MapPin } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { DemoCourierFinder } from "@/features/lojista/demo/demo-courier-map";

export const metadata: Metadata = { title: "Buscar motoboys — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Buscar motoboys"
        description="Motoboys fictícios disponíveis em até 30 km da sua loja, no mapa e em lista, ou por cidade e bairro."
        action={<ButtonLink href="/demo/lojista/regiao" variant="ghost" size="sm"><MapPin className="size-4" aria-hidden /> Motoboys por bairro</ButtonLink>}
      />
      <DemoCourierFinder />
    </>
  );
}
