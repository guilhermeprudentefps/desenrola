import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleAlert, CircleCheck, Eye, ShieldCheck } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { AccountForm, CourierProfileForm } from "@/features/account/profile-forms";
import { getMyCourierProfile } from "@/features/account/queries";
import { PhotoUploader } from "@/features/courier/photo-uploader";
import { getMyPublicCard, getMyServedNeighborhoods, profileGaps, signCourierPhotos } from "@/features/courier/queries";
import { ServedNeighborhoodsEditor } from "@/features/courier/served-neighborhoods-editor";
import { SkillsEditor } from "@/features/courier/skills-editor";
import { CourierCard } from "@/features/couriers/courier-card";
import { requireRole } from "@/lib/auth/dal";
import { ONBOARDING_ROUTE } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Perfil — Motoboy" };

export default async function Page() {
  const { profile, email } = await requireRole("motoboy");
  const courier = await getMyCourierProfile(profile.id);
  if (!courier) redirect(ONBOARDING_ROUTE);

  const [card, photos, served] = await Promise.all([getMyPublicCard(profile.id), signCourierPhotos([courier.photo_path]), getMyServedNeighborhoods(profile.id)]);
  const photoUrl = courier.photo_path ? photos.get(courier.photo_path) ?? null : null;
  const gaps = profileGaps(courier, profile.phone);
  const total = 5;
  const done = total - gaps.length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Seu perfil" description="O que as lojas veem quando buscam motoboys, e os dados privados da sua conta." />

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{gaps.length === 0 ? "Perfil completo" : "Complete seu perfil"}</CardTitle>
            <CardDescription>{done} de {total} itens preenchidos</CardDescription>
          </div>
          {gaps.length === 0 && <CircleCheck className="size-7 text-status-700" aria-hidden />}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-ink/8" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Perfil preenchido">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        {gaps.length > 0 && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {gaps.map((g) => (
              <li key={g.key} className="flex gap-2 rounded-xl bg-brand-50 p-3 text-sm">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden />
                <span><span className="font-semibold">{g.label}:</span> <span className="text-ink/75">{g.hint}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="flex flex-col gap-5">
            <div>
              <CardTitle>Foto de perfil</CardTitle>
              <CardDescription>Ajuda a loja a reconhecer você na hora da entrega.</CardDescription>
            </div>
            <PhotoUploader profileId={profile.id} name={courier.display_name} photoUrl={photoUrl} hasPhoto={Boolean(courier.photo_path)} />
          </Card>

          <Card className="flex flex-col gap-5">
            <div>
              <CardTitle>Perfil profissional e contato</CardTitle>
              <CardDescription>
                Nome de exibição, região e quais canais as lojas podem solicitar. WhatsApp e telefone são autorizados separadamente.
                A data de nascimento é privada: as lojas veem só a idade.
              </CardDescription>
            </div>
            <CourierProfileForm
              mode="edit"
              defaultValues={{
                displayName: courier.display_name,
                birthDate: courier.birth_date ?? "",
                state: courier.state,
                city: courier.city,
                neighborhood: courier.neighborhood,
                showPhone: courier.show_phone,
                showWhatsapp: courier.show_whatsapp,
              }}
            />
          </Card>

          <Card className="flex flex-col gap-5">
            <div>
              <CardTitle>Habilidades</CardTitle>
              <CardDescription>Até 20 itens curtos. Aparecem no seu cartão na busca das lojas.</CardDescription>
            </div>
            <SkillsEditor initial={courier.skills} />
          </Card>

          {/* Só com a migration 20261217000100 aplicada (served = null quando a coluna não existe). */}
          {served && (
            <Card className="flex flex-col gap-5">
              <div>
                <CardTitle>Bairros atendidos</CardTitle>
                <CardDescription>Até 20 bairros onde você aceita trabalhar. Aparecem para as lojas na busca por raio. Só o nome do bairro: seu endereço não é pedido.</CardDescription>
              </div>
              <ServedNeighborhoodsEditor initial={served} homeNeighborhood={courier.neighborhood} />
            </Card>
          )}

          <Card className="flex flex-col gap-5">
            <div>
              <CardTitle>Dados da conta</CardTitle>
              <CardDescription>Privados. E-mail de acesso: <span className="font-medium text-ink">{email}</span></CardDescription>
            </div>
            <AccountForm defaultValues={{ fullName: profile.fullName, phone: profile.phone ?? "" }} />
          </Card>
        </div>

        <aside aria-labelledby="previa" className="flex h-fit flex-col gap-3 lg:sticky lg:top-24">
          <h2 id="previa" className="flex items-center gap-2 text-sm font-semibold text-muted"><Eye className="size-4" aria-hidden /> Como as lojas veem você</h2>
          {card ? (
            <CourierCard courier={card} photoUrl={photoUrl} />
          ) : (
            <p className="rounded-card border border-line bg-white p-5 text-sm text-muted">Prévia indisponível agora. Recarregue a página.</p>
          )}
          <p className="flex gap-2 text-xs text-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Seu número nunca aparece no cartão. Ele só é entregue quando uma loja com assinatura ativa solicita contato, e apenas pelos canais que você autorizou.
          </p>
        </aside>
      </div>
    </div>
  );
}
