import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DemoNotice } from "@/features/demo/demo-notice";
import { MotoboyProfileForm } from "@/features/motoboy/profile-form";

export const metadata: Metadata = { title: "Perfil — Motoboy" };

export default function Page() {
  return (
    <>
      <PageHeader title="Meu perfil" description="Informações que lojistas da sua região veem ao buscar motoboys." />
      <DemoNotice />
      <MotoboyProfileForm />
    </>
  );
}
