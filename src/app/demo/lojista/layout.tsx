import { DemoAccount, DemoBell, DemoExit, DemoScenarioBar, DemoTagBadge, DEMO_ROOT } from "@/features/lojista/demo/demo-shell-parts";
import { LojistaDemoProvider } from "@/features/lojista/lojista-demo-context";
import { LojistaShell } from "@/features/lojista/shell/lojista-shell";
import { StoreSwitcher } from "@/features/lojista/store-switcher";

// Área DEMONSTRATIVA do lojista: mesma casca e navegação da área real (prefixo /demo),
// sem login, sem Supabase e sem chamadas externas. Estado só na memória do navegador.
export default function Layout({ children }: LayoutProps<"/demo/lojista">) {
  return (
    <LojistaDemoProvider>
      <LojistaShell
        root={DEMO_ROOT}
        tag={<DemoTagBadge />}
        store={<StoreSwitcher />}
        bell={<DemoBell />}
        account={<DemoAccount />}
        footer={<DemoExit />}
        notice={<DemoScenarioBar />}
      >
        {children}
      </LojistaShell>
    </LojistaDemoProvider>
  );
}
