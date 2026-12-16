import type { Metadata } from "next";
import { DemoHome } from "@/features/lojista/demo/demo-home";

export const metadata: Metadata = { title: "Início — Demonstração" };

export default function Page() {
  return <DemoHome />;
}
