import { unstable_rethrow } from "next/navigation";
import { logServerError } from "@/lib/observability/log";
import { getCurrentStore } from "./queries";
import { LiveStoreSwitcher } from "./store-controls";

/** Barra superior do lojista: loja ativa (lida no servidor). */
export async function LojistaTopbar() {
  // Fica no layout (fora do error.tsx da área): sem a loja, a barra só não mostra o seletor.
  let result: Awaited<ReturnType<typeof getCurrentStore>>;
  try {
    result = await getCurrentStore();
  } catch (err) {
    unstable_rethrow(err);
    logServerError("layout.lojistaTopbar", err);
    return null;
  }
  const { stores, current } = result;
  if (!current) return null;
  return <LiveStoreSwitcher stores={stores.map((s) => ({ id: s.id, name: s.name, paid: s.paid, trial: s.paid && !s.plan && Boolean(s.trialUntil), accessStatus: s.accessStatus }))} currentId={current.id} />;
}
