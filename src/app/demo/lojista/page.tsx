import type { Metadata } from "next";
import { DemoNotice } from "@/features/demo/demo-notice";
import { LojistaDashboard } from "@/features/lojista/lojista-dashboard";

export const metadata: Metadata = { title: "Início — Lojista" };

export default function Page() {
  return (
    <>
      <DemoNotice />
      <LojistaDashboard />
    </>
  );
}
