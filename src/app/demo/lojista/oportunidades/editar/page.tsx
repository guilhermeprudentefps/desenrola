import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/states";
import { DemoOpportunityEdit } from "@/features/lojista/demo/demo-opportunity-edit";

export const metadata: Metadata = { title: "Editar oportunidade — Demonstração" };

export default function Page() {
  return <Suspense fallback={<LoadingState />}><DemoOpportunityEdit /></Suspense>;
}
