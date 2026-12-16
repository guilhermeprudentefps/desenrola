import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, Briefcase, CircleAlert, Eye, EyeOff, Heart, History, Lock, MapPin, Megaphone, MessageCircle, Phone, Store, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Stat } from "@/components/ui/stat";
import { LiveAvailability } from "@/features/account/live-availability";
import { getMyCourierProfile } from "@/features/account/queries";
import { LiveOpportunityBrowser } from "@/features/interests/live-browser";
import { getMyInterests } from "@/features/interests/queries";
import { getMyNotifications, getUnreadCount } from "@/features/notifications/queries";
import { profileGaps, signCourierPhotos } from "@/features/courier/queries";
import { InstallAppCard } from "@/features/pwa/install-app";
import { cn } from "@/lib/utils/cn";
import { getOpenOpportunities } from "@/features/opportunities/queries";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";
import { formatRelativeTime } from "@/lib/utils/text";

export const metadata: Metadata = { title: "Início — Motoboy" };

export default async function Page() {
  const { profile } = await requireRole("motoboy");
  const courier = await getMyCourierProfile(profile.id);
  if (!courier) redirect(ONBOARDING_ROUTE);

  const [opportunities, interests, unread, recent, photos] = await Promise.all([
    getOpenOpportunities({ state: courier.state, city: courier.city }),
    getMyInterests(profile.id),
    getUnreadCount(),
    getMyNotifications({ limit: 3 }),
    signCourierPhotos([courier.photo_path]),
  ]);
  const activeQueues = interests.filter((i) => !i.removed_at);
  const queue = activeQueues.map((i) => i.store_id);
  const gaps = profileGaps(courier, profile.phone);
  const photoUrl = courier.photo_path ? photos.get(courier.photo_path) ?? null : null;
  const nearby = opportunities.filter((o) => o.neighborhood.localeCompare(courier.neighborhood, "pt-BR", { sensitivity: "base" }) === 0).length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">Olá,</p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{profile.fullName.split(" ")[0]}</h1>
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-4 text-brand" aria-hidden /> {courier.neighborhood}, {courier.city}/{courier.state}</p>
      </div>

      <InstallAppCard />

      <LiveAvailability isAvailable={courier.is_available} changedLabel={formatRelativeTime(courier.availability_changed_at)} />

      {gaps.length > 0 && (
        <Link href="/motoboy/perfil" className="flex items-center gap-3 rounded-card border border-brand/25 bg-white p-4 shadow-card hover:border-brand/50">
          <CircleAlert className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">Complete seu perfil</span>
            <span className="block text-muted">Falta: {gaps.map((g) => g.label.toLowerCase()).join(", ")}.</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-brand" aria-hidden />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
        <Stat tone="brand" icon={Briefcase} value={opportunities.length} label="Oportunidades abertas" hint={`em ${courier.city}/${courier.state}`} />
        <Stat icon={MapPin} value={nearby} label="No seu bairro" hint={courier.neighborhood} />
        <Stat icon={Heart} value={queue.length} label="Filas de interesse" hint="lojas em que você entrou" />
        <Stat icon={Bell} value={unread} label="Não lidas" hint="notificações" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="recentes">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="recentes" className="text-lg font-bold">Oportunidades na sua região</h2>
              <Link href="/motoboy/oportunidades" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Ver todas <ArrowRight className="size-4" aria-hidden /></Link>
            </div>
            <LiveOpportunityBrowser opportunities={opportunities} queueStoreIds={queue} regionLabel={`${courier.city}/${courier.state}`} limit={2} />
          </section>

          <section aria-labelledby="avisos">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="avisos" className="text-lg font-bold">Notificações recentes</h2>
              <Link href="/motoboy/notificacoes" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-700">Central <ArrowRight className="size-4" aria-hidden /></Link>
            </div>
            {recent.length === 0 ? (
              <p className="rounded-card border border-line bg-white p-5 text-sm text-muted">Nenhum aviso ainda. Entre na fila de uma loja para ser avisado das novas oportunidades dela.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {recent.map((n) => (
                  <li key={n.id}>
                    <Link href={n.opportunity_id ? `/motoboy/historico#vaga-${n.opportunity_id}` : "/motoboy/notificacoes"} className={cn("flex items-center gap-3 rounded-card border bg-white p-4 shadow-card hover:border-brand/50", n.read_at ? "border-line" : "border-brand/30")}>
                      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", n.read_at ? "bg-ink/6 text-muted" : "bg-brand-50 text-brand")}><Megaphone className="size-4" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{n.body}</span>
                        <span className="text-xs text-muted">{formatRelativeTime(n.created_at)}{n.read_at ? "" : " · não lida"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-4 self-start">
        <aside aria-labelledby="resumo-perfil" className="flex flex-col gap-4 rounded-card border border-line bg-white p-5 shadow-card">
          <h2 id="resumo-perfil" className="sr-only">Resumo do perfil</h2>
          <div className="flex items-center gap-3">
            <Avatar name={courier.display_name} src={photoUrl} online={courier.is_available} />
            <div className="min-w-0">
              <p className="truncate font-semibold">{courier.display_name}</p>
              <p className="text-sm text-muted">{courier.neighborhood}</p>
            </div>
          </div>
          <ul className="flex flex-col gap-2 text-sm">
            <ChannelRow icon={MessageCircle} label="WhatsApp" shown={courier.show_whatsapp} />
            <ChannelRow icon={Phone} label="Telefone" shown={courier.show_phone} />
          </ul>
          <ButtonLink href="/motoboy/perfil" variant="outline" size="sm"><UserRound className="size-4" aria-hidden /> Editar perfil</ButtonLink>
        </aside>

        <section aria-labelledby="filas" className="flex flex-col gap-3 rounded-card border border-line bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 id="filas" className="font-bold">Suas filas</h2>
            <Link href="/motoboy/interesses" className="text-sm font-semibold text-brand hover:text-brand-700">Gerenciar</Link>
          </div>
          {activeQueues.length === 0 ? (
            <p className="text-sm text-muted">Você ainda não está na fila de nenhuma loja.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {activeQueues.slice(0, 5).map((i) => (
                <li key={i.id} className="flex items-center gap-2"><Store className="size-4 shrink-0 text-muted" aria-hidden /><span className="truncate">{i.storeName ?? "Loja indisponível"}</span></li>
              ))}
              {activeQueues.length > 5 && <li className="text-xs text-muted">e mais {activeQueues.length - 5}</li>}
            </ul>
          )}
          <Link href="/motoboy/historico" className="flex items-center gap-1.5 border-t border-line pt-3 text-sm font-semibold text-ink/80 hover:text-brand"><History className="size-4" aria-hidden /> Histórico de oportunidades</Link>
        </section>

        <section aria-labelledby="contatos" className="flex flex-col gap-2 rounded-card border border-dashed border-line bg-white/60 p-5">
          <h2 id="contatos" className="flex items-center gap-2 font-bold"><Lock className="size-4 text-muted" aria-hidden /> Lojas que pediram seu contato</h2>
          <p className="text-sm text-muted">
            Cada pedido de contato fica registrado, mas ainda não pode ser exibido para você com segurança. Esta lista será liberada numa próxima etapa.
          </p>
        </section>
        </div>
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
        {shown ? "autorizado" : "não autorizado"}
      </span>
    </li>
  );
}
