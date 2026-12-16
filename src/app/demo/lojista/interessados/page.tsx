import type { Metadata } from "next";
import { DemoInterested } from "@/features/lojista/demo/demo-interested";

export const metadata: Metadata = { title: "Interessados — Demonstração" };

export default function Page() {
  return <DemoInterested />;
}
