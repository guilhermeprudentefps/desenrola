import { Construction } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { PageHeader } from "./page-header";

/** Conteúdo honesto para áreas cuja funcionalidade ainda não foi implementada. */
export function AreaPlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState
          icon={Construction}
          title="Área em desenvolvimento"
          description="Esta seção será liberada junto com o login e os perfis. Nenhum dado é exibido por enquanto."
        />
      </Card>
    </>
  );
}
