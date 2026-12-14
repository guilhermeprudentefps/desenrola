import { ArrowLeft, MapPin } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <EmptyState
        icon={MapPin}
        title="Página não encontrada"
        description="O endereço acessado não existe ou foi removido."
        action={<ButtonLink href="/"><ArrowLeft className="size-4" aria-hidden /> Ir para o início</ButtonLink>}
      />
    </main>
  );
}
