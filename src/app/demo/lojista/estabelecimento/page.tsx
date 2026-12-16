import type { Metadata } from "next";
import { DemoEstablishment } from "@/features/lojista/demo/demo-establishment";

export const metadata: Metadata = { title: "Meu estabelecimento — Demonstração" };

export default function Page() {
  return <DemoEstablishment />;
}
