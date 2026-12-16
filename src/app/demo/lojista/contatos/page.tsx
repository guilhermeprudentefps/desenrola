import type { Metadata } from "next";
import { DemoContacts } from "@/features/lojista/demo/demo-contacts";

export const metadata: Metadata = { title: "Histórico e contatos — Demonstração" };

export default function Page() {
  return <DemoContacts />;
}
