import type { Metadata } from "next";
import { MapPin } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { CourierSearch } from "@/features/lojista/courier-search";

export const metadata: Metadata = { title: "Buscar motoboys — Demonstração" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Buscar motoboys"
        description="Motoboys fictícios por cidade e bairro, com disponibilidade. Disponíveis aparecem com destaque."
        action={<ButtonLink href="/demo/lojista/regiao" variant="ghost" size="sm"><MapPin className="size-4" aria-hidden /> Motoboys por bairro</ButtonLink>}
      />
      <CourierSearch />
    </>
  );
}
