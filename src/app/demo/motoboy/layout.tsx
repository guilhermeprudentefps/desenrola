import { AppShell } from "@/components/layout/app-shell";
import { demoCourier } from "@/features/demo/data";
import { AvailabilityChip } from "@/features/motoboy/availability";
import { MotoboyDemoProvider } from "@/features/motoboy/motoboy-demo-context";

// Fase 04 (interface): área DEMONSTRATIVA, sem login e sem Supabase.
// Proteção por papel no servidor (proxy + RLS) entra junto com a autenticação real.
export default function Layout({ children }: LayoutProps<"/demo/motoboy">) {
  return (
    <MotoboyDemoProvider>
      <AppShell role="motoboy" topbar={<AvailabilityChip />} demo={{ userName: demoCourier.fullName }}>
        {children}
      </AppShell>
    </MotoboyDemoProvider>
  );
}
