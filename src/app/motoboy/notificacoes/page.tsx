import type { Metadata } from "next";
import { NotificationsPage } from "@/features/notifications/notifications-page";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Notificações — Motoboy" };

export default async function Page({ searchParams }: PageProps<"/motoboy/notificacoes">) {
  await requireRole("motoboy");
  const { filtro } = await searchParams;
  return <NotificationsPage role="motoboy" filter={typeof filtro === "string" ? filtro : undefined} />;
}
