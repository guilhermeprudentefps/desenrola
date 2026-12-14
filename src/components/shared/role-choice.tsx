import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Props = { href: string; title: string; description: string; icon: LucideIcon; highlight?: boolean };

/** Cartão grande de escolha de perfil (tela de abertura). */
export function RoleChoice({ href, title, description, icon: Icon, highlight }: Props) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center gap-4 rounded-card p-4 text-left transition-all active:scale-[0.99] sm:p-5",
        highlight
          ? "bg-brand text-white shadow-brand hover:bg-brand-600"
          : "bg-white text-ink ring-1 ring-white/10 hover:bg-ice",
      )}
    >
      <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", highlight ? "bg-white/15" : "bg-brand-50 text-brand")}>
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-lg font-bold leading-tight">{title}</span>
        <span className={cn("text-sm", highlight ? "text-white/85" : "text-muted")}>{description}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
