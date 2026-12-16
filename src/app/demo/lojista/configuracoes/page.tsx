import type { Metadata } from "next";
import { DemoSettings } from "@/features/lojista/demo/demo-settings";

export const metadata: Metadata = { title: "Configurações — Demonstração" };

export default function Page() {
  return <DemoSettings />;
}
