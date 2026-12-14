import type { Metadata } from "next";
import { NotificationsPage } from "@/features/notifications/notifications-page";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Notificações — Lojista" };

export default async function Page({ searchParams }: PageProps<"/lojista/notificacoes">) {
  await requireRole("lojista");
  const { filtro } = await searchParams;
  return <NotificationsPage role="lojista" filter={typeof filtro === "string" ? filtro : undefined} />;
}
