"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

// Âncoras absolutas: o cabeçalho também é usado nas páginas institucionais.
const links = [
  { href: "/#como-funciona", label: "Como funciona" },
  { href: "/#para-quem", label: "Para quem" },
  { href: "/#planos", label: "Planos" },
  { href: "/#duvidas", label: "Dúvidas" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="relative z-30">
      <div className="mx-auto flex h-20 w-full max-w-6xl items-center gap-6 px-5 sm:px-8">
        <Link href="/" aria-label="Desenrola — início"><Logo tone="light" /></Link>
        <nav aria-label="Seções" className="ml-6 hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-4 py-2 text-sm font-medium text-white/70 transition-colors hover:bg-white/8 hover:text-white">{l.label}</Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <ButtonLink href="/entrar" variant="ghost" size="sm" className="text-white hover:bg-white/10">Entrar</ButtonLink>
          <ButtonLink href="/cadastro" size="sm">Criar conta</ButtonLink>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="menu-mobile"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          className="ml-auto grid size-11 place-items-center rounded-full text-white ring-1 ring-white/15 hover:bg-white/10 md:hidden"
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </div>

      <div id="menu-mobile" className={cn("absolute inset-x-3 top-[4.5rem] rounded-3xl bg-ink-800 p-3 shadow-2xl ring-1 ring-white/10 md:hidden", !open && "hidden")}>
        <nav aria-label="Seções" className="flex flex-col">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-2xl px-4 py-3 font-medium text-white/85 hover:bg-white/8">{l.label}</Link>
          ))}
        </nav>
        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
          <ButtonLink href="/entrar" variant="ghost" className="text-white ring-1 ring-white/15 hover:bg-white/10">Entrar</ButtonLink>
          <ButtonLink href="/cadastro">Criar conta</ButtonLink>
        </div>
      </div>
    </header>
  );
}
