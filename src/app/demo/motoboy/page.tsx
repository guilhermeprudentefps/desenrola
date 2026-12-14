import type { Metadata } from "next";
import { DemoNotice } from "@/features/demo/demo-notice";
import { MotoboyDashboard } from "@/features/motoboy/motoboy-dashboard";

export const metadata: Metadata = { title: "Início — Motoboy" };

export default function Page() {
  return (
    <>
      <DemoNotice />
      <MotoboyDashboard />
    </>
  );
}
