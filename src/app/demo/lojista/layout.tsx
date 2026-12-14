import { AppShell } from "@/components/layout/app-shell";
import { demoMerchant } from "@/features/demo/data";
import { LojistaDemoProvider } from "@/features/lojista/lojista-demo-context";
import { StoreSwitcher } from "@/features/lojista/store-switcher";

// Fase 04 (interface): área DEMONSTRATIVA, sem login e sem Supabase.
// Proteção por papel no servidor (proxy + RLS) entra junto com a autenticação real.
export default function Layout({ children }: LayoutProps<"/demo/lojista">) {
  return (
    <LojistaDemoProvider>
      <AppShell role="lojista" topbar={<StoreSwitcher />} demo={{ userName: demoMerchant.fullName }}>
        {children}
      </AppShell>
    </LojistaDemoProvider>
  );
}
