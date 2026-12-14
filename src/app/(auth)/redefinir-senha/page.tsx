import type { Metadata } from "next";
import { ResetPasswordForm } from "@/features/auth/password-forms";

export const metadata: Metadata = { title: "Nova senha" };

// Acesso só com sessão (aberta pelo link de recuperação): o proxy redireciona quem não tem.
// A action confere a sessão de novo no servidor antes de trocar a senha.
export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Crie uma nova senha</h1>
      <p className="mt-2 mb-8 text-muted">Depois de salvar, você segue direto para o seu painel.</p>
      <ResetPasswordForm />
    </>
  );
}
