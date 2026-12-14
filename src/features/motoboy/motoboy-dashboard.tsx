"use client";

import Link from "next/link";
import { ArrowRight, Briefcase, Eye, EyeOff, Heart, MapPin, MessageCircle, Phone, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/stat";
import { AvailabilityPanel } from "./availability";
import { useMotoboyDemo } from "./motoboy-demo-context";
import { OpportunityBrowser } from "./opportunity-browser";

export function MotoboyDashboard() {
  const { profile, opportunities, interestStoreIds } = useMotoboyDemo();
  const openCount = opportunities.filter((o) => o.status === "aberta").length;
  const nearby = opportunities.filter((o) => o.status === "aberta" && o.neighborhood === profile.neighborhood).length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">Olá,</p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{profile.fullName.split(" ")[0]}</h1>
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-4 text-brand" aria-hidden /> {profile.neighborhood}, {profile.city}/{profile.state}</p>
      </div>

      <AvailabilityPanel compact />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
        <Stat tone="brand" icon={Briefcase} value={openCount} label="Oportunidades abertas" hint={`em ${profile.city}/${profile.state}`} />
        <Stat icon={MapPin} value={nearby} label={`No seu bairro`} hint={profile.neighborhood} />
        <Stat icon={Heart} value={interestStoreIds.size} label="Filas de interesse" hint="lojas em que você entrou" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="recentes">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="recentes" className="text-lg font-bold">Oportunidades recentes</h2>
            <Link href="/demo/motoboy/oportunidades" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">
              Ver todas <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <OpportunityBrowser limit={2} />
        </section>

        <aside aria-labelledby="resumo-perfil" className="flex flex-col gap-4 self-start rounded-card border border-line bg-white p-5 shadow-card">
          <h2 id="resumo-perfil" className="sr-only">Resumo do perfil</h2>
          <div className="flex items-center gap-3">
            <Avatar name={profile.fullName} online={profile.isAvailable} />
            <div>
              <p className="font-semibold">{profile.displayName}</p>
              <p className="text-sm text-muted">{profile.age} anos · {profile.neighborhood}</p>
            </div>
          </div>
          <ul className="flex flex-wrap gap-1.5" aria-label="Habilidades">
            {profile.skills.map((s) => <li key={s} className="rounded-full bg-ice px-2.5 py-1 text-xs font-medium">{s}</li>)}
          </ul>
          <ul className="flex flex-col gap-2 text-sm">
            <ChannelRow icon={MessageCircle} label="WhatsApp" shown={profile.showWhatsapp} />
            <ChannelRow icon={Phone} label="Telefone" shown={profile.showPhone} />
          </ul>
          <ButtonLink href="/demo/motoboy/perfil" variant="outline" size="sm"><UserRound className="size-4" aria-hidden /> Editar perfil</ButtonLink>
        </aside>
      </div>
    </div>
  );
}

function ChannelRow({ icon: Icon, label, shown }: { icon: typeof Phone; label: string; shown: boolean }) {
  return (
    <li className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2"><Icon className="size-4 text-muted" aria-hidden /> {label}</span>
      <span className={shown ? "flex items-center gap-1 text-xs font-semibold text-status-700" : "flex items-center gap-1 text-xs text-muted"}>
        {shown ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
        {shown ? "visível para lojistas" : "oculto"}
      </span>
    </li>
  );
}
