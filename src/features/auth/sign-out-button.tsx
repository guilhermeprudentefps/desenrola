import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { signOutAction } from "./actions";

/** Logout por Server Action (form POST): funciona mesmo sem JavaScript. */
export function SignOutButton({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        aria-label={compact ? "Sair da conta" : undefined}
        title={compact ? "Sair da conta" : undefined}
        className={cn("inline-flex items-center gap-2 rounded-control text-sm font-medium transition-colors", className)}
      >
        <LogOut className="size-4" aria-hidden />
        {!compact && "Sair"}
      </button>
    </form>
  );
}
