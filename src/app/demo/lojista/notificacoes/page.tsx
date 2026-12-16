import type { Metadata } from "next";
import { DemoNotifications } from "@/features/lojista/demo/demo-notifications";

export const metadata: Metadata = { title: "Notificações — Demonstração" };

export default function Page() {
  return <DemoNotifications />;
}
