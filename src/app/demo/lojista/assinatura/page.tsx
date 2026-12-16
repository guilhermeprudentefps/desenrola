import type { Metadata } from "next";
import { DemoPlans } from "@/features/lojista/demo/demo-plans";

export const metadata: Metadata = { title: "Planos e assinatura — Demonstração" };

export default function Page() {
  return <DemoPlans />;
}
