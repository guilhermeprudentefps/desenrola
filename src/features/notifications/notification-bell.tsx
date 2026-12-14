import Link from "next/link";
import { Bell } from "lucide-react";
import { getUnreadCount } from "./queries";

/** Sino com contador de não lidas (barra superior). */
export async function NotificationBell({ href }: { href: string }) {
  const unread = await getUnreadCount();
  return (
    <Link href={href} aria-label={unread ? `Notificações: ${unread} não lidas` : "Notificações"} className="relative grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink">
      <Bell className="size-5" aria-hidden />
      {unread > 0 && (
        <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[0.65rem] font-bold leading-4 text-white">{unread > 9 ? "9+" : unread}</span>
      )}
    </Link>
  );
}
