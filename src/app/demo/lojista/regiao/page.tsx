import type { Metadata } from "next";
import { DemoRegion } from "@/features/lojista/demo/demo-region";

export const metadata: Metadata = { title: "Mapa e região — Demonstração" };

export default function Page() {
  return <DemoRegion />;
}
