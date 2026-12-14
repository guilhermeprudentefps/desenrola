import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { SignOutButton } from "@/features/auth/sign-out-button";

/** Telas de conta fora das áreas (roteador do painel e cadastro complementar). */
export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-4 px-5">
          <Link href="/" aria-label="Desenrola — início"><Logo /></Link>
          <SignOutButton className="px-3 py-2 text-muted hover:bg-ink/5 hover:text-ink" />
        </div>
      </header>
      <main id="conteudo" className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:py-12">{children}</main>
    </div>
  );
}
