import { getCurrentStore } from "./queries";
import { LiveStoreSwitcher } from "./store-controls";

/** Barra superior do lojista: loja ativa (lida no servidor). */
export async function LojistaTopbar() {
  const { stores, current } = await getCurrentStore();
  if (!current) return null;
  return <LiveStoreSwitcher stores={stores.map((s) => ({ id: s.id, name: s.name, paid: s.paid }))} currentId={current.id} />;
}
